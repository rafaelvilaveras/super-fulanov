import Phaser from 'phaser';
import Peer, { type DataConnection } from 'peerjs';
import { SKINS } from '../art/sprites';
import { cleanName, validSkin, type Profile } from '../systems/Profile';
import { MAX_PLAYERS, type ClientMsg, type HostMsg, type LobbyPlayer, type PlayerId } from './protocol';

// Rede P2P via WebRTC (PeerJS). O host é a autoridade; os clientes só mandam input.
// A sinalização usa o servidor público do PeerJS: o jogo continua sendo um site estático.

const PREFIX = 'super-fulanov-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sem I e O, para não confundir com 1 e 0
const CONNECT_TIMEOUT_MS = 10_000;

/** Atraso artificial (ms) em tudo que é enviado, para testar com lag: ?lag=150 na URL */
const LAG = Number(new URLSearchParams(location.search).get('lag') ?? 0) || 0;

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
    private peer: Peer,
    profile: Profile,
  ) {
    super();
    this.players = [{ id: 'h', name: profile.name, skin: profile.skin }];
    peer.on('connection', (conn) => this.accept(conn));
  }

  /** Cria a sala (tenta outro código se o sorteado já estiver em uso). */
  static create(profile: Profile, tries = 4): Promise<NetHost> {
    const code = randomCode();
    return new Promise((resolve, reject) => {
      const peer = new Peer(PREFIX + code);
      peer.once('open', () => resolve(new NetHost(code, peer, profile)));
      peer.once('error', (err) => {
        peer.destroy();
        if (err.type === 'unavailable-id' && tries > 0) NetHost.create(profile, tries - 1).then(resolve, reject);
        else reject(new Error(errorText(err.type)));
      });
    });
  }

  private accept(conn: DataConnection) {
    conn.on('open', () => {
      const reason = this.started ? 'Partida em andamento' : this.players.length >= MAX_PLAYERS ? 'Sala cheia' : null;
      if (reason) {
        conn.send({ t: 'reject', reason } satisfies HostMsg);
        setTimeout(() => conn.close(), 500);
        return;
      }
      const id = `c${this.nextId++}`;
      const used = new Set(this.players.map((p) => p.skin));
      const skin = SKINS.findIndex((_, i) => !used.has(i));
      this.players.push({ id, name: this.uniqueName(SKINS[skin].name.toUpperCase(), id), skin });
      this.conns.set(id, conn);
      conn.on('data', (data) => {
        const msg = data as ClientMsg;
        if (msg.t === 'hello') this.introduce(id, msg.name, msg.skin);
        else this.emit('msg', id, msg);
      });
      conn.on('close', () => this.drop(id));
      conn.on('error', () => this.drop(id));
      this.send(id, { t: 'welcome', id });
      this.syncLobby();
    });
  }

  /** Cliente mandou nome e cor: usa a cor se estiver livre; nome repetido ganha número */
  private introduce(id: PlayerId, name: unknown, skin: unknown) {
    const player = this.players.find((p) => p.id === id);
    if (!player || this.started) return;
    const clean = cleanName(name);
    if (clean) player.name = this.uniqueName(clean, id);
    if (validSkin(skin) && !this.players.some((p) => p.id !== id && p.skin === skin)) player.skin = skin;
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
    this.conns.delete(id);
    this.players = this.players.filter((p) => p.id !== id);
    this.syncLobby();
    this.emit('leave', id);
  }

  private syncLobby() {
    this.broadcast({ t: 'lobby', players: this.players });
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
  private closed = false;

  private constructor(
    readonly code: string,
    private peer: Peer,
    private conn: DataConnection,
  ) {
    super();
    conn.on('data', (data) => this.receive(data as HostMsg));
    conn.on('close', () => this.fail('O host saiu da partida'));
    peer.on('error', (err) => this.fail(errorText(err.type)));
  }

  /** Entra na sala; resolve quando o host aceita (welcome). */
  static join(code: string, profile: Profile): Promise<NetClient> {
    return new Promise((resolve, reject) => {
      const peer = new Peer();
      let settled = false;
      const timer = window.setTimeout(() => fail('O host não respondeu'), CONNECT_TIMEOUT_MS);
      const fail = (reason: string) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        peer.destroy();
        reject(new Error(reason));
      };
      peer.once('error', (err) => fail(errorText(err.type)));
      peer.once('open', () => {
        const conn = peer.connect(PREFIX + code, { serialization: 'json', reliable: true });
        conn.on('data', function first(data) {
          const msg = data as HostMsg;
          if (msg.t === 'reject') return fail(msg.reason);
          if (msg.t !== 'welcome') return;
          conn.off('data', first);
          settled = true;
          window.clearTimeout(timer);
          const client = new NetClient(code, peer, conn);
          client.myId = msg.id;
          client.send({ t: 'hello', name: profile.name, skin: profile.skin });
          resolve(client);
        });
      });
    });
  }

  private receive(msg: HostMsg) {
    if (msg.t === 'lobby') {
      this.players = msg.players;
      this.emit('lobby', this.players);
    }
    this.emit('msg', msg);
  }

  private fail(reason: string) {
    if (this.closed) return;
    this.closed = true;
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
