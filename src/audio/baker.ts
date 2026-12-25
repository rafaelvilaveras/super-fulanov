// Estante dos sons prontos: pede as amostras aos workers na ordem em que vão fazer falta, guarda as que chegam e
// solta as que ninguém toca quando passam do limite de memória. Funciona antes de o navegador liberar o áudio.

import { HANDHELD } from '../controls/device';
import type { Card, Order, Reply } from './worker';

export type { Card } from './worker';

/** Taxa de tudo (o AudioContext é aberto nela: o ConvolverNode exige a mesma) */
export const RATE = 48000;
const MEMORY = (HANDHELD ? 60 : 90) * 1048576;
/** Um núcleo fica para o jogo e outro para o navegador */
const CREW = Math.min(2, Math.max(1, (navigator.hardwareConcurrency || 2) - 2));

interface Shelf {
  takes: AudioBuffer[];
  /** Versões já pedidas (prontas ou a caminho) */
  asked: Set<number>;
  last: AudioBuffer | null;
  used: number;
  bytes: number;
}
type Task = { name: string; take: number };

let cards: Record<string, Card> | null = null;
let crew: { worker: Worker; task: Task | null }[] = [];
const shelves = new Map<string, Shelf>();
/** Quem está esperando um som tocar já, e depois o elenco da fase */
let urgent: Task[] = [];
let queue: Task[] = [];
/** Trechos de nome do elenco atual: não saem da memória */
let cast: string[] = [];
const waiting = new Map<string, ((sample: AudioBuffer) => void)[]>();
let bytes = 0;

export const cardOf = (name: string): Card | undefined => cards?.[name];

function open() {
  if (crew.length) return;
  crew = Array.from({ length: CREW }, () => {
    const hand = { worker: new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), task: null as Task | null };
    hand.worker.onerror = (e) => console.warn('[som] o preparo dos sons falhou:', e.message);
    hand.worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if ('cards' in data) {
        if (!cards) {
          cards = data.cards;
          prepare(cast);
        }
        return;
      }
      const task = hand.task!;
      hand.task = null;
      store(task, data.channels, data.rate);
      pump();
    };
    return hand;
  });
}

function pump() {
  if (!cards) return;
  for (const hand of crew) {
    if (hand.task) continue;
    const task = urgent.shift() ?? queue.shift();
    if (!task) return;
    hand.task = task;
    hand.worker.postMessage({ ...task, rate: RATE } satisfies Order);
  }
}

const shelfOf = (name: string) => {
  let shelf = shelves.get(name);
  if (!shelf) shelves.set(name, (shelf = { takes: [], asked: new Set(), last: null, used: performance.now(), bytes: 0 }));
  return shelf;
};

function store({ name }: Task, channels: Float32Array<ArrayBuffer>[], rate: number) {
  const sample = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: rate });
  channels.forEach((c, i) => sample.copyToChannel(c, i));
  const shelf = shelfOf(name);
  const size = channels.length * channels[0].byteLength;
  shelf.takes.push(sample);
  shelf.bytes += size;
  bytes += size;
  for (const ready of waiting.get(name) ?? []) ready(sample);
  waiting.delete(name);
  if (bytes > MEMORY) tidy();
}

/** Solta os sons fora do elenco, do que está parado há mais tempo para o mais recente */
function tidy() {
  const idle = [...shelves].filter(([name, s]) => s.takes.length && !inCast(name)).sort((a, b) => a[1].used - b[1].used);
  for (const [name, shelf] of idle) {
    if (bytes <= MEMORY * 0.85) return;
    bytes -= shelf.bytes;
    shelves.delete(name);
  }
}

const matches = (name: string, part: string) => name === part || name.startsWith(`${part}.`);
const inCast = (name: string) => cast.some((part) => matches(name, part));

function ask(name: string, take: number, list: Task[]) {
  const { asked } = shelfOf(name);
  if (asked.has(take)) return;
  asked.add(take);
  list.push({ name, take });
}

/**
 * O elenco de agora, do mais ao menos importante: nomes ou começos de nome (`step`, `beast.larva`). O que ainda não
 * foi feito do elenco anterior sai da fila. Primeiro uma versão de cada som, depois as variações.
 */
export function prepare(parts: string[]) {
  cast = parts;
  open();
  if (!cards) return;
  for (const { name, take } of queue) shelves.get(name)?.asked.delete(take);
  queue = [];
  const names = [...new Set(parts.flatMap((part) => Object.keys(cards!).filter((name) => matches(name, part))))];
  if (import.meta.env.DEV) for (const part of parts) if (!names.some((name) => matches(name, part))) console.warn(`[som] nada no banco para preparar: ${part}`);
  const most = Math.max(0, ...names.map((name) => cards![name].takes));
  for (let take = 0; take < most; take++) for (const name of names) if (take < cards[name].takes) ask(name, take, queue);
  pump();
}

/** Uma versão pronta do som, diferente da última; se não há nenhuma, pede na frente de tudo e devolve null */
export function sampleOf(name: string): AudioBuffer | null {
  const shelf = shelfOf(name);
  shelf.used = performance.now();
  const fresh = shelf.takes.length > 1 ? shelf.takes.filter((t) => t !== shelf.last) : shelf.takes;
  if (fresh.length) return (shelf.last = fresh[Math.floor(Math.random() * fresh.length)]);
  open();
  const late = queue.findIndex((t) => t.name === name);
  if (late >= 0) urgent.push(...queue.splice(late, 1));
  else ask(name, 0, urgent);
  pump();
  return null;
}

/** Chama `ready` com o som assim que houver uma versão (na hora, se já há) */
export function whenReady(name: string, ready: (sample: AudioBuffer) => void) {
  const sample = sampleOf(name);
  if (sample) return ready(sample);
  waiting.set(name, [...(waiting.get(name) ?? []), ready]);
}

/** Para medir: quantos sons prontos, quantos na fila e quanta memória */
export const shelfReport = () => ({ sounds: shelves.size, takes: [...shelves.values()].reduce((n, s) => n + s.takes.length, 0), queued: queue.length + urgent.length, mb: bytes / 1048576 });
