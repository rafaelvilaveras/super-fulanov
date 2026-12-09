import Phaser from 'phaser';
import { netLog } from './netLog';

// Relay LAN: em vez de WebRTC direto, as mensagens passam pelo servidor do `pnpm dev`
// (plugin em scripts/vite-lan-relay.ts), usando o WebSocket que o Vite já abre para o hot reload.
// Serve para redes que entregam a página mas bloqueiam conexão direta entre navegadores.
// Imita só o pedaço do PeerJS que o Peer.ts usa (Peer: on/once/connect/destroy; DataConnection:
// open/send/on/off/close), para o resto do código não saber qual transporte está em uso.

/** Mesmo nome de evento no plugin do servidor */
const EVENT = 'fulanov:relay';
const STATS_EVERY_MS = 5000;

export type RelayFrame =
  | { op: 'register'; peer: string }
  | { op: 'unregister'; peer: string }
  | { op: 'open'; peer: string }
  | { op: 'error'; peer: string; type: string }
  | { op: 'connect'; from: string; to: string; conn: string }
  | { op: 'opened'; peer: string; conn: string }
  | { op: 'data'; from: string; to: string; conn: string; data: unknown }
  | { op: 'close'; from: string; to: string; conn: string };

/** Só existe no `pnpm dev` (no build publicado o import.meta.hot some) */
export const relayAvailable = () => !!import.meta.hot;

const peers = new Map<string, RelayPeer>();
let listening = false;

function sendFrame(frame: RelayFrame) {
  import.meta.hot?.send(EVENT, frame);
}

function listen() {
  const hot = import.meta.hot;
  if (listening || !hot) return;
  listening = true;
  hot.on(EVENT, (frame: RelayFrame) => {
    switch (frame.op) {
      case 'open':
      case 'error':
      case 'opened':
        return peers.get(frame.peer)?.handle(frame);
      case 'connect':
      case 'data':
      case 'close':
        return peers.get(frame.to)?.handle(frame);
    }
  });
  hot.on('vite:ws:disconnect', () => {
    netLog('relay', 'WebSocket com o servidor do jogo caiu');
    for (const peer of [...peers.values()]) peer.lost();
  });
  hot.on('vite:ws:connect', () => netLog('relay', 'WebSocket com o servidor do jogo conectado'));
}

const randomId = (prefix: string) => `${prefix}${Math.random().toString(36).slice(2, 10)}`;

export class RelayPeer extends Phaser.Events.EventEmitter {
  readonly id: string;
  private conns = new Map<string, RelayConn>();
  private destroyed = false;

  constructor(id?: string) {
    super();
    this.id = id ?? randomId('guest-');
    listen();
    peers.set(this.id, this);
    netLog('relay', `registrando ${this.id}`);
    sendFrame({ op: 'register', peer: this.id });
  }

  /** Abre conexão com outro peer (o host); o 'open' vem quando o servidor confirma. */
  connect(to: string, _options?: object) {
    const conn = new RelayConn(this.id, to, randomId('c-'));
    this.conns.set(conn.connId, conn);
    netLog('relay', `conectando a ${to}`);
    sendFrame({ op: 'connect', from: this.id, to, conn: conn.connId });
    return conn;
  }

  handle(frame: RelayFrame) {
    if (this.destroyed) return;
    switch (frame.op) {
      case 'open':
        netLog('relay', `${this.id} registrado no servidor`);
        return this.emit('open', this.id);
      case 'error':
        netLog('relay', `${this.id} erro: ${frame.type}`);
        return this.emit('error', { type: frame.type });
      case 'opened':
        return this.conns.get(frame.conn)?.markOpen();
      case 'connect': {
        netLog('relay', `conexão recebida de ${frame.from}`);
        const conn = new RelayConn(this.id, frame.from, frame.conn);
        this.conns.set(conn.connId, conn);
        this.emit('connection', conn);
        // Como no PeerJS: quem recebe 'connection' registra o 'open' em seguida
        setTimeout(() => conn.markOpen(), 0);
        return;
      }
      case 'data':
        return this.conns.get(frame.conn)?.receive(frame.data);
      case 'close':
        this.conns.get(frame.conn)?.remoteClosed();
        this.conns.delete(frame.conn);
        return;
    }
  }

  /** WebSocket caiu: tudo que estava aberto fecha */
  lost() {
    for (const conn of this.conns.values()) conn.remoteClosed();
    this.conns.clear();
    this.emit('error', { type: 'socket-closed' });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const conn of this.conns.values()) conn.close();
    this.conns.clear();
    peers.delete(this.id);
    sendFrame({ op: 'unregister', peer: this.id });
    netLog('relay', `${this.id} saiu`);
    this.removeAllListeners();
  }
}

export class RelayConn extends Phaser.Events.EventEmitter {
  open = false;
  private closed = false;
  private tx = 0;
  private rx = 0;
  private statsTimer = 0;

  constructor(
    private readonly self: string,
    readonly peer: string,
    readonly connId: string,
  ) {
    super();
  }

  markOpen() {
    if (this.open || this.closed) return;
    this.open = true;
    netLog('relay', `conexão ${this.self} ↔ ${this.peer} aberta`);
    // Resumo do tráfego a cada 5 s (mensagens individuais seriam dezenas por segundo)
    this.statsTimer = window.setInterval(() => {
      if (this.tx || this.rx) netLog('relay', `${this.peer}: enviadas ${this.tx}, recebidas ${this.rx} em 5 s`);
      this.tx = this.rx = 0;
    }, STATS_EVERY_MS);
    this.emit('open');
  }

  send(data: unknown) {
    if (!this.open) return;
    this.tx++;
    sendFrame({ op: 'data', from: this.self, to: this.peer, conn: this.connId, data });
  }

  receive(data: unknown) {
    if (!this.open) return;
    this.rx++;
    this.emit('data', data);
  }

  remoteClosed() {
    if (this.closed) return;
    this.finish();
    netLog('relay', `conexão com ${this.peer} fechada pelo outro lado`);
    this.emit('close');
  }

  close() {
    if (this.closed) return;
    sendFrame({ op: 'close', from: this.self, to: this.peer, conn: this.connId });
    this.finish();
    this.emit('close');
  }

  private finish() {
    this.closed = true;
    this.open = false;
    window.clearInterval(this.statsTimer);
  }
}
