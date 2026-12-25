import Phaser from 'phaser';
import Peer, { type DataConnection } from 'peerjs';
import { SKINS } from '../art/sprites';
import { cleanName, validModel, validSkin, type Profile } from '../systems/Profile';
import { netLog } from './netLog';
import { MAX_PLAYERS, type ClientMsg, type HostMsg, type LobbyPlayer, type PlayerId } from './protocol';
import { RelayPeer, relayAvailable } from './relay';

// Rede P2P via WebRTC (PeerJS). O host é a autoridade; os clientes só mandam input.
// A sinalização usa o servidor público do PeerJS: o jogo continua sendo um site estático.
// No `pnpm dev` usa o relay LAN (mensagens pelo servidor do Vite); ?rede=p2p força o WebRTC.

const PREFIX = 'super-fulanov-';
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sem I e O, para não confundir com 1 e 0
const CONNECT_TIMEOUT_MS = 10_000;

const params = new URLSearchParams(location.search);

/** Atraso artificial (ms) em tudo que é enviado, para testar com lag: ?lag=150 na URL */
const LAG = Number(params.get('lag') ?? 0) || 0;

/** 'relay' = pelo servidor do pnpm dev (rede local); 'p2p' = WebRTC direto */
export const TRANSPORT: 'relay' | 'p2p' = relayAvailable() && params.get('rede') !== 'p2p' ? 'relay' : 'p2p';
netLog('rede', `transporte: ${TRANSPORT === 'relay' ? 'relay LAN (servidor do pnpm dev)' : 'P2P WebRTC (PeerJS)'}`);
if (LAG) netLog('rede', `lag artificial: ${LAG} ms`);

/**
 * Cria o "peer" do transporte em uso. O RelayPeer imita a parte do PeerJS usada aqui,
 * por isso o cast: o resto do arquivo não precisa saber qual é.
 */
function makePeer(id?: string): Peer {
  if (TRANSPORT === 'relay') return new RelayPeer(id) as unknown as Peer;
  const options = {
    debug: 2, // avisos e erros do PeerJS vão para o log de rede
    logFunction: (level: number, ...rest: unknown[]) => netLog('peerjs', `[${level}] ${rest.map(String).join(' ')}`),
  };
  const peer = id ? new Peer(id, options) : new Peer(options);
  peer.on('open', (pid) => netLog('peerjs', `conectado ao servidor de salas como ${pid}`));
  peer.on('disconnected', () => netLog('peerjs', 'desconectado do servidor de salas'));
  peer.on('close', () => netLog('peerjs', 'peer encerrado'));
  peer.on('error', (err) => netLog('peerjs', `erro: ${err.type} — ${err.message}`));
  return peer;
}

const delayed = (fn: () => void) => (LAG > 0 ? window.setTimeout(fn, LAG) : fn());

function randomCode() {
  return Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
}

/** Link que já entra na sala */
export const inviteLink = (code: string) => `${location.origin}${location.pathname}?sala=${code}`;

/** Código da sala vindo do link (?sala=ABCD), se houver */
export const codeFromUrl = () => new URLSearchParams(location.search).get('sala')?.toUpperCase() ?? null;

function errorText(type: string) {
  switch (type) {
    case 'peer-unavailable':
      return 'Sala não encontrada';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Sem conexão com o servidor de salas';
    case 'browser-incompatible':
      return 'Navegador sem suporte a WebRTC';
    default:
      return `Erro de rede (${type})`;
  }
}

/**
 * Host da partida. Eventos: `lobby` (jogadores), `msg` (id, mensagem do cliente), `leave` (id).
 */
export class NetHost extends Phaser.Events.EventEmitter {
  readonly role = 'host' as const;
  readonly myId: PlayerId = 'h';
  players: LobbyPlayer[];
  /** Partida em andamento: ninguém novo entra */
  started = false;
  private conns = new Map<PlayerId, DataConnection>();
  private nextId = 1;

  private constructor(
    readonly code: string,
    /** Arena da partida */
    readonly map: string,
    private peer: Peer,
    profile: Profile,
  ) {
    super();
    this.players = [{ id: 'h', name: profile.name, skin: profile.skin, model: profile.model }];
    peer.on('connection', (conn) => this.accept(conn));
  }

  /** Cria a sala (tenta outro código se o sorteado já estiver em uso). */
  static create(profile: Profile, map: string, tries = 4): Promise<NetHost> {
    const code = randomCode();
    netLog('host', `criando sala ${code}`);
    return new Promise((resolve, reject) => {
      const peer = makePeer(PREFIX + code);
      peer.once('open', () => {
        netLog('host', `sala ${code} aberta, esperando jogadores`);
        resolve(new NetHost(code, map, peer, profile));
      });
      peer.once('error', (err) => {
        netLog('host', `falha ao criar sala ${code}: ${err.type}`);
        peer.destroy();
        if (err.type === 'unavailable-id' && tries > 0) NetHost.create(profile, map, tries - 1).then(resolve, reject);
        else reject(new Error(errorText(err.type)));
      });
    });
  }

  private accept(conn: DataConnection) {
    netLog('host', `pedido de conexão de ${conn.peer}`);
    conn.on('error', (err) => netLog('host', `erro na conexão com ${conn.peer}: ${err.type ?? err}`));
    conn.on('open', () => {
      const reason = this.started ? 'Partida em andamento' : this.players.length >= MAX_PLAYERS ? 'Sala cheia' : null;
      if (reason) {
        netLog('host', `recusou ${conn.peer}: ${reason}`);
        conn.send({ t: 'reject', reason } satisfies HostMsg);
        setTimeout(() => conn.close(), 500);
        return;
      }
      const id = `c${this.nextId++}`;
      const used = new Set(this.players.map((p) => p.skin));
      const skin = SKINS.findIndex((_, i) => !used.has(i));
      this.players.push({ id, name: this.uniqueName(SKINS[skin].name.toUpperCase(), id), skin, model: 0 });
      this.conns.set(id, conn);
      conn.on('data', (data) => {
        const msg = data as ClientMsg;
        if (msg.t === 'hello') this.introduce(id, msg.name, msg.skin, msg.model);
        else this.emit('msg', id, msg);
      });
      conn.on('close', () => this.drop(id));
      conn.on('error', () => this.drop(id));
      netLog('host', `${conn.peer} entrou como ${id}`);
      this.send(id, { t: 'welcome', id });
      this.syncLobby();
    });
  }

  /** Cliente mandou nome, cor e modelo: usa a cor se estiver livre (o modelo pode repetir); nome repetido ganha número */
  private introduce(id: PlayerId, name: unknown, skin: unknown, model: unknown) {
    const player = this.players.find((p) => p.id === id);
    if (!player || this.started) return;
    const clean = cleanName(name);
    if (clean) player.name = this.uniqueName(clean, id);
    if (validSkin(skin) && !this.players.some((p) => p.id !== id && p.skin === skin)) player.skin = skin;
    if (validModel(model)) player.model = model;
    this.syncLobby();
  }

  private uniqueName(name: string, id: PlayerId) {
    const taken = (n: string) => this.players.some((p) => p.id !== id && p.name === n);
    if (!taken(name)) return name;
    for (let i = 2; ; i++) {
      const candidate = `${name.slice(0, 8)} ${i}`;
      if (!taken(candidate)) return candidate;
    }
  }

  private drop(id: PlayerId) {
    if (!this.conns.has(id)) return;
    netLog('host', `${id} saiu`);
    this.conns.delete(id);
    this.players = this.players.filter((p) => p.id !== id);
    this.syncLobby();
    this.emit('leave', id);
  }

  private syncLobby() {
    this.broadcast({ t: 'lobby', players: this.players, map: this.map });
    this.emit('lobby', this.players);
  }

  send(id: PlayerId, msg: HostMsg) {
    const conn = this.conns.get(id);
    if (conn?.open) delayed(() => conn.send(msg));
  }

  broadcast(msg: HostMsg) {
    for (const id of this.conns.keys()) this.send(id, msg);
  }

  close() {
    netLog('host', `sala ${this.code} fechada`);
    this.peer.destroy();
    this.removeAllListeners();
  }
}

/**
 * Cliente. Eventos: `lobby` (jogadores), `msg` (mensagem do host), `closed` (motivo).
 */
export class NetClient extends Phaser.Events.EventEmitter {
  readonly role = 'client' as const;
  myId: PlayerId = '';
  players: LobbyPlayer[] = [];
  /** Arena da partida (vem com a lista de jogadores) */
  map: string | null = null;
  private closed = false;

  private constructor(
    readonly code: string,
    private peer: Peer,
    private conn: DataConnection,
  ) {
    super();
    conn.on('data', (data) => this.receive(data as HostMsg));
    conn.on('close', () => this.fail('Quem criou a sala saiu da partida'));
    peer.on('error', (err) => this.fail(errorText(err.type)));
  }

  /** Entra na sala; resolve quando o host aceita (welcome). */
  static join(code: string, profile: Profile): Promise<NetClient> {
    netLog('client', `entrando na sala ${code}`);
    return new Promise((resolve, reject) => {
      const peer = makePeer();
      let settled = false;
      const timer = window.setTimeout(() => fail('Quem criou a sala não respondeu'), CONNECT_TIMEOUT_MS);
      const fail = (reason: string) => {
        if (settled) return;
        settled = true;
        netLog('client', `não entrou na sala ${code}: ${reason}`);
        window.clearTimeout(timer);
        peer.destroy();
        reject(new Error(reason));
      };
      peer.once('error', (err) => fail(errorText(err.type)));
      peer.once('open', () => {
        netLog('client', `pedindo conexão ao host da sala ${code}`);
        const conn = peer.connect(PREFIX + code, { serialization: 'json', reliable: true });
        conn.on('open', () => netLog('client', 'canal com o host aberto, esperando boas-vindas'));
        conn.on('error', (err) => netLog('client', `erro na conexão com o host: ${err.type ?? err}`));
        conn.on('data', function first(data) {
          const msg = data as HostMsg;
          if (msg.t === 'reject') return fail(msg.reason);
          if (msg.t !== 'welcome') return;
          conn.off('data', first);
          settled = true;
          netLog('client', `entrou na sala ${code} como ${msg.id}`);
          window.clearTimeout(timer);
          const client = new NetClient(code, peer, conn);
          client.myId = msg.id;
          client.send({ t: 'hello', name: profile.name, skin: profile.skin, model: profile.model });
          resolve(client);
        });
      });
    });
  }

  private receive(msg: HostMsg) {
    if (msg.t === 'lobby') {
      this.players = msg.players;
      this.map = msg.map;
      this.emit('lobby', this.players);
    }
    this.emit('msg', msg);
  }

  private fail(reason: string) {
    if (this.closed) return;
    this.closed = true;
    netLog('client', `sessão encerrada: ${reason}`);
    this.emit('closed', reason);
  }

  send(msg: ClientMsg) {
    if (this.conn.open) delayed(() => this.conn.send(msg));
  }

  close() {
    this.closed = true;
    this.peer.destroy();
    this.removeAllListeners();
  }
}

export type Net = NetHost | NetClient;

/** Sessão de rede atual (sobrevive às trocas de cena: lobby → arena → placar) */
let current: Net | null = null;
export const getNet = () => current;
export function setNet(net: Net | null) {
  if (current && current !== net) current.close();
  current = net;
}
