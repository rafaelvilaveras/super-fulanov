import type { Plugin, WebSocketClient } from 'vite';

// Relay LAN do Super Fulanov (só no `pnpm dev`): repassa mensagens entre navegadores pelo
// WebSocket do hot reload do Vite. Par do lado do navegador: src/net/relay.ts.
// Útil quando a rede entrega a página mas bloqueia WebRTC direto entre os PCs.

const EVENT = 'fulanov:relay';
const STATS_EVERY_MS = 10_000;

type Frame =
  | { op: 'register'; peer: string }
  | { op: 'unregister'; peer: string }
  | { op: 'connect'; from: string; to: string; conn: string }
  | { op: 'data'; from: string; to: string; conn: string; data: unknown }
  | { op: 'close'; from: string; to: string; conn: string };

export function lanRelay(): Plugin {
  return {
    name: 'fulanov-lan-relay',
    apply: 'serve',
    configureServer(server) {
      const log = (msg: string) => server.config.logger.info(`[relay] ${msg}`, { timestamp: true });
      const peers = new Map<string, WebSocketClient>();
      const conns = new Map<string, { a: string; b: string }>();
      const addresses = new WeakMap<object, string>();
      const watched = new WeakSet<object>();
      let forwarded = 0;

      server.ws.on('connection', (socket, req) => {
        addresses.set(socket, req.socket.remoteAddress ?? '?');
      });

      const reply = (client: WebSocketClient, frame: object) => client.send(EVENT, frame as Record<string, unknown>);

      /** Remove o peer e avisa o outro lado de cada conexão dele */
      const drop = (peer: string, why: string) => {
        if (!peers.delete(peer)) return;
        for (const [id, c] of conns) {
          if (c.a !== peer && c.b !== peer) continue;
          const other = c.a === peer ? c.b : c.a;
          const target = peers.get(other);
          if (target) reply(target, { op: 'close', from: peer, to: other, conn: id });
          conns.delete(id);
        }
        log(`${peer} saiu (${why}); peers: ${peers.size}`);
      };

      server.ws.on(EVENT, (frame: Frame, client: WebSocketClient) => {
        switch (frame.op) {
          case 'register': {
            const owner = peers.get(frame.peer);
            if (owner && owner !== client) {
              reply(client, { op: 'error', peer: frame.peer, type: 'unavailable-id' });
              return;
            }
            peers.set(frame.peer, client);
            // Quando o WebSocket fecha (aba fechada, rede caiu), tira os peers daquele navegador
            if (!watched.has(client.socket)) {
              watched.add(client.socket);
              client.socket.on('close', () => {
                for (const [id, c] of [...peers]) if (c === client) drop(id, 'WebSocket fechou');
              });
            }
            log(`${frame.peer} registrado de ${addresses.get(client.socket) ?? '?'}; peers: ${peers.size}`);
            reply(client, { op: 'open', peer: frame.peer });
            return;
          }
          case 'unregister':
            drop(frame.peer, 'saiu da sala');
            return;
          case 'connect': {
            const target = peers.get(frame.to);
            if (!target) {
              log(`${frame.from} tentou ${frame.to}: não existe`);
              reply(client, { op: 'error', peer: frame.from, type: 'peer-unavailable' });
              return;
            }
            conns.set(frame.conn, { a: frame.from, b: frame.to });
            reply(target, frame);
            reply(client, { op: 'opened', peer: frame.from, conn: frame.conn });
            log(`${frame.from} conectou a ${frame.to}`);
            return;
          }
          case 'data': {
            const target = peers.get(frame.to);
            if (target) {
              reply(target, frame);
              forwarded++;
            }
            return;
          }
          case 'close': {
            conns.delete(frame.conn);
            const target = peers.get(frame.to);
            if (target) reply(target, frame);
            log(`conexão ${frame.from} ↔ ${frame.to} fechada`);
            return;
          }
        }
      });

      const timer = setInterval(() => {
        if (forwarded) log(`${forwarded} mensagens repassadas em ${STATS_EVERY_MS / 1000} s`);
        forwarded = 0;
      }, STATS_EVERY_MS);
      server.httpServer?.on('close', () => clearInterval(timer));
      log('relay LAN ativo (pnpm dev --host para jogar entre PCs da rede)');
    },
  };
}
