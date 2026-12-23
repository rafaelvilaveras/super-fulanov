// Prepara os sons fora do laço do jogo: recebe um nome, devolve as amostras prontas (quem pede é o audio/baker.ts).

import { bake, BANK, type Sound } from './bank';

/** O que se precisa saber de um som para tocá-lo */
export type Card = Omit<Sound, 'make'>;
export interface Order {
  name: string;
  take: number;
  rate: number;
}
export type Reply = { cards: Record<string, Card> } | { channels: Float32Array<ArrayBuffer>[]; rate: number };

const send = (reply: Reply, transfer: Transferable[] = []) => self.postMessage(reply, { transfer });

send({ cards: Object.fromEntries(Object.entries(BANK).map(([name, { make: _, ...card }]) => [name, card])) });

self.onmessage = ({ data }: MessageEvent<Order>) => {
  const made = bake(data.name, data.take, data.rate);
  send(made, made.channels.map((c) => c.buffer));
};
