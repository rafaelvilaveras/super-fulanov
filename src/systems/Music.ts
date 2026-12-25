// A música do jogo. Ela vem gravada em trechos (scripts/music/, pnpm gen:music) e aqui é montada ao vivo: os trechos se
// emendam no compasso, com a cauda de um soando por cima do começo do outro, e o clima escolhe quais se ouvem.
//
//   fase      calma em camadas (bed = a base, song1 e song2 = a melodia, pulse = a tensão) e a luta (war1, war2)
//   chefe     intro, uma dupla por forma (m1a e m1b, m2a e m2b, m3a e m3b), break = o tombo entre elas e end = a morte
//   título    title e epilogue (a, b)
//   frases    signs1 e signs2, por ato: segredo, arma, fase vencida e morte, no tom da fase
//
// Tudo aqui pode ser pedido antes de o navegador liberar o som: começa a tocar quando ele deixar.

import { cutOf, measure, shelfReport, stock, TAIL, themeOf, type Cut } from '../audio/records';
import { CAMPAIGN } from '../data/rooms';
import { mixer, type Desk } from './Mixer';

/** Descanso no altar, calma, alguém procura o jogador, luta */
export type Mood = 'rest' | 'calm' | 'tense' | 'war';
const SIGNS = ['secret', 'weapon', 'clear', 'death'] as const;
export type Sign = (typeof SIGNS)[number];

/** Os trechos de cada tipo de música, do mais urgente para o menos */
const PARTS = {
  tour: ['bed', 'song1', 'pulse', 'war1', 'war2', 'song2'],
  reel: ['a', 'b'],
  duel: ['intro', 'm1a', 'm1b', 'break', 'm2a', 'm2b', 'm3a', 'm3b', 'end'],
};
const REELS = ['title', 'epilogue'];
/** Lugares que não são fase: de quem é a música deles */
const GUESTS: Record<string, string> = { ruinas: 'cripta', profunda: 'masmorras', 'arena-01': 'fundicao' };

/** O volume de cada camada da calma: `echo` é a melodia nas voltas em que ela descansaria */
const LAYERS: Record<Mood, { bed: number; song: number; echo: number; pulse: number }> = {
  rest: { bed: 0.45, song: 1, echo: 1, pulse: 0 },
  calm: { bed: 1, song: 1, echo: 0, pulse: 0 },
  tense: { bed: 1, song: 0.35, echo: 0, pulse: 1 },
  war: { bed: 1, song: 0.35, echo: 0, pulse: 1 }, // só até a luta entrar
};

/** O relógio (ms), e até quantos segundos à frente os trechos ficam marcados: aba escondida só acorda de segundo em segundo */
const TICK = 200;
const AHEAD = 2.6;
/** Folga (s) para o que começa agora */
const SOON = 0.05;
/** Segundos para sumir: a luta que acabou, a música que dá lugar a outra */
const FALL = 2.2;
const CROSS = 1.1;
/** Quanto sobra da música enquanto soa uma frase */
const UNDER = 0.35;

let mood: Mood = 'calm';
let playing: Program | null = null;
/** Trechos que logo vão fazer falta (a próxima fase, o chefe) */
let soon: Cut[] = [];
let clock = 0;

// ------------------------------------------------------------------ o prato

/** Uma fila de trechos, um depois do outro */
interface Line {
  /** O trecho de cada volta (null = acabou) */
  pick: (turn: number) => string | null;
  /** O volume de cada volta, que pode mudar com ela soando */
  level?: (turn: number) => number;
}
interface Slot {
  line: Line;
  turn: number;
  cut: Cut;
  at: number;
  end: number;
  voice: { src: AudioBufferSourceNode; out: GainNode; level: number } | null;
}

/** Toca filas que começam juntas, com um volume só */
class Deck {
  private readonly fader: GainNode;
  private readonly queue: { line: Line; edge: number; turn: number }[];
  private slots: Slot[] = [];

  /** `rise` = segundos até chegar ao volume cheio */
  constructor(
    private desk: Desk,
    private theme: string,
    start: number,
    lines: Line[],
    rise = 0,
  ) {
    this.fader = desk.ctx.createGain();
    this.fader.connect(busOf(desk));
    if (rise) {
      this.fader.gain.value = 0;
      this.fade(1, start, rise);
    }
    this.queue = lines.map((line) => ({ line, edge: start, turn: 0 }));
    this.fill();
  }

  /** Marca o que vem a seguir; trecho que só agora ficou pronto entra no meio, no ponto certo */
  fill() {
    const now = this.desk.ctx.currentTime;
    for (const q of this.queue)
      while (q.edge < now + AHEAD) {
        const part = q.line.pick(q.turn);
        if (!part) q.edge = Infinity;
        else {
          const cut: Cut = [this.theme, part];
          const at = q.edge;
          q.edge += measure(cut).length;
          this.slots.push({ line: q.line, turn: q.turn++, cut, at, end: q.edge, voice: null });
        }
      }
    this.slots = this.slots.filter((s) => s.end + TAIL > now);
    for (const s of this.slots) {
      const level = s.line.level?.(s.turn) ?? 1;
      if (!s.voice) this.start(s, level, now);
      else if (s.voice.level !== level) {
        s.voice.out.gain.setTargetAtTime(level, now, 0.35);
        s.voice.level = level;
      }
    }
  }

  private start(s: Slot, level: number, now: number) {
    const sound = cutOf(s.cut);
    const at = Math.max(s.at, now + 0.02);
    if (!sound || at >= s.end) return;
    const { ctx } = this.desk;
    const src = ctx.createBufferSource();
    const out = ctx.createGain();
    src.buffer = sound;
    src.connect(out).connect(this.fader);
    out.gain.value = at > s.at ? 0 : level;
    if (at > s.at) out.gain.setTargetAtTime(level, at, 0.25);
    src.start(at, at - s.at);
    s.voice = { src, out, level };
  }

  /** O próximo tempo ou compasso desta música depois de `t` */
  next(unit: 'beat' | 'bar', t: number) {
    const s = this.slots.filter((o) => o.at <= t).at(-1) ?? this.slots[0];
    const step = measure(s.cut)[unit];
    return s.at + Math.max(0, Math.ceil((t - s.at) / step - 1e-6)) * step;
  }

  fade(to: number, at: number, seconds: number) {
    const { gain } = this.fader;
    gain.cancelScheduledValues(at);
    gain.setTargetAtTime(to, at, seconds / 4);
  }

  /** Some e para */
  close(at: number, seconds: number) {
    this.fade(0, at, seconds);
    for (const { voice } of this.slots) voice?.src.stop(at + seconds * 1.6);
  }
}

// ------------------------------------------------------------------ programas

/** O que toca num lugar */
interface Program {
  readonly name: string;
  readonly parts: string[];
  update(desk: Desk, now: number): void;
  leave(now: number, seconds: number): void;
}

/** Uma fase: a calma em camadas e a luta, que entra no próximo tempo e sai no próximo compasso */
class Tour implements Program {
  readonly parts = PARTS.tour;
  private calm: Deck | null = null;
  private war: Deck | null = null;
  /** Quando a luta que está de saída acaba de sumir (0 = não está saindo) */
  private gone = 0;
  private calms = 0;
  private wars = 0;

  constructor(readonly name: string) {}

  update(desk: Desk, now: number) {
    if (this.gone && now > this.gone) {
      this.war?.close(now, 0.1);
      this.war = null;
      this.gone = 0;
    }
    const inWar = this.war && !this.gone;
    const fight = mood === 'war' && this.battles().length > 0;
    if (fight && !inWar) this.charge(desk, now);
    else if (!fight && inWar) this.settle(desk, now);
    else if (!this.calm && !this.war && cutOf([this.name, 'bed'])) this.calm = this.rounds(desk, now + SOON, 1);
    this.calm?.fill();
    this.war?.fill();
  }

  leave(now: number, seconds: number) {
    this.calm?.close(now, seconds);
    this.war?.close(now, seconds);
  }

  private battles() {
    return ['war1', 'war2'].filter((part) => cutOf([this.name, part]));
  }

  /** As voltas da calma: a melodia aparece volta sim, volta não, e as duas se revezam */
  private rounds(desk: Desk, at: number, rise: number) {
    const first = this.calms++;
    return new Deck(
      desk,
      this.name,
      at,
      [
        { pick: () => 'bed', level: () => LAYERS[mood].bed },
        { pick: (turn) => `song${1 + (((turn >> 1) + first) % 2)}`, level: (turn) => LAYERS[mood][turn % 2 ? 'echo' : 'song'] },
        { pick: () => 'pulse', level: () => LAYERS[mood].pulse },
      ],
      rise,
    );
  }

  private charge(desk: Desk, now: number) {
    if (this.war) {
      // Ainda estava saindo: volta a subir de onde está
      this.war.fade(1, now, 0.5);
      this.gone = 0;
      this.calm?.close(now, 0.8);
    } else {
      const at = this.calm?.next('beat', now + SOON) ?? now + SOON;
      const first = this.wars++;
      this.calm?.close(at, 0.9);
      this.war = new Deck(desk, this.name, at, [
        {
          pick: (turn) => {
            const ready = this.battles();
            return ready[(turn + first) % ready.length] ?? 'war1';
          },
        },
      ]);
    }
    this.calm = null;
  }

  private settle(desk: Desk, now: number) {
    const at = this.war!.next('bar', now + SOON);
    this.war!.fade(0, at, FALL);
    this.gone = at + FALL * 1.3;
    this.calm = this.rounds(desk, at, FALL);
  }
}

/** Dois trechos que se revezam: o título e o epílogo */
class Reel implements Program {
  readonly parts = PARTS.reel;
  private deck: Deck | null = null;

  constructor(readonly name: string) {}

  update(desk: Desk, now: number) {
    if (!this.deck && cutOf([this.name, 'a'])) this.deck = new Deck(desk, this.name, now + SOON, [{ pick: (turn) => 'ab'[turn % 2] }]);
    this.deck?.fill();
  }

  leave(now: number, seconds: number) {
    this.deck?.close(now, seconds);
  }
}

/** A luta com um chefe: calada até o urro, segue as deixas das cenas dele (entities/enemies/boss/Molt.ts) */
class Duel implements Program {
  readonly parts = PARTS.duel;
  private deck: Deck | null = null;
  /** Quando a fase volta a tocar, depois da morte dele */
  private over = Infinity;

  constructor(
    readonly name: string,
    private back: string,
  ) {}

  update(_desk: Desk, now: number) {
    this.deck?.fill();
    if (now > this.over) change(new Tour(this.back));
  }

  leave(now: number, seconds: number) {
    this.deck?.close(now, seconds);
    this.deck = null;
  }

  /** Já: `once` toca uma vez e `loop` fica se repetindo */
  cue(once: string[], loop: string[] = []) {
    const desk = mixer();
    if (!desk || !themeOf(this.name)) return;
    const now = desk.ctx.currentTime;
    this.leave(now, 0.5);
    this.deck = new Deck(desk, this.name, now + SOON, [
      { pick: (turn) => once[turn] ?? (loop.length ? loop[(turn - once.length) % loop.length] : null) },
    ]);
  }

  finish() {
    this.cue(['end']);
    const desk = mixer();
    if (desk && themeOf(this.name)) this.over = desk.ctx.currentTime + measure([this.name, 'end']).length + 3;
  }
}

// ------------------------------------------------------------------ a vez de cada um

const cutsOf = (name: string, parts: string[]) => parts.map((part): Cut => [name, part]);

let bus: GainNode | null = null;
/** Por onde passa tudo, menos as frases: é o que se abaixa para elas */
function busOf({ ctx, music }: Desk) {
  if (!bus) {
    bus = ctx.createGain();
    bus.connect(music);
  }
  return bus;
}

function tick() {
  const act = (playing && themeOf(playing.name)?.act) ?? 1;
  const mine = playing ? cutsOf(playing.name, playing.parts) : [];
  // As frases e o começo do que vem logo passam na frente das variações
  stock([...mine.slice(0, 4), ...cutsOf(`signs${act}`, [...SIGNS]), ...soon.slice(0, 2), ...mine.slice(4), ...soon.slice(2)]);
  const desk = mixer();
  if (desk) playing?.update(desk, desk.ctx.currentTime);
}

function change(next: Program | null, seconds = CROSS) {
  const desk = mixer();
  if (desk) playing?.leave(desk.ctx.currentTime, seconds);
  playing = next;
  clock ||= window.setInterval(tick, TICK);
  tick();
}

const themeFor = (place: string) => ((CAMPAIGN as readonly string[]).includes(place) || REELS.includes(place) ? place : (GUESTS[place] ?? 'cripta'));

/** A música de um lugar (fase, arena, `title`, `epilogue`). Se já é ela que toca, segue sem recomeçar */
export function startMusic(place: string, as: Mood = 'calm') {
  mood = as;
  soon = [];
  const name = themeFor(place);
  if (playing?.name !== name) change(REELS.includes(name) ? new Reel(name) : new Tour(name));
}

/** Deixa pronta a música do lugar para onde se vai */
export function readyMusic(place: string) {
  const name = themeFor(place);
  soon = cutsOf(name, REELS.includes(name) ? PARTS.reel : PARTS.tour);
}

/** O clima do momento: vale para as fases e as arenas */
export function setMood(to: Mood) {
  if (to === mood) return;
  mood = to;
  tick();
}

export const stopMusic = (seconds = 0.8) => change(null, seconds);

/** Quanto subir a altura de um som para ele soar no tom da música que toca (os sinos dos achados são em Ré menor) */
export const inKey = () => 2 ** (((playing && themeOf(playing.name)?.key) ?? 0) / 12);

let phrase: GainNode | null = null;
/** Uma frase curta do ato, no tom da música que toca */
export function sting(sign: Sign) {
  const desk = mixer();
  const theme = playing && themeOf(playing.name);
  if (!desk || !theme) return;
  const cut: Cut = [`signs${theme.act}`, sign];
  const sound = cutOf(cut);
  if (!sound) return;
  const { ctx, music } = desk;
  const now = ctx.currentTime;
  phrase?.gain.setTargetAtTime(0, now, 0.08);
  phrase = ctx.createGain();
  const src = ctx.createBufferSource();
  src.buffer = sound;
  src.playbackRate.value = inKey();
  src.connect(phrase).connect(music);
  src.start();
  const { gain } = busOf(desk);
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(UNDER, now, 0.06);
  gain.setTargetAtTime(1, now + measure(cut).length / src.playbackRate.value, 0.6);
}

/** As deixas da luta com um chefe */
export const bossMusic = {
  /** A fase tem um chefe: a música dele fica pronta */
  ready(boss: string) {
    soon = cutsOf(boss, PARTS.duel);
  },
  /** Ele acorda: a fase se cala antes do urro */
  wake: (boss: string) => change(new Duel(boss, playing?.name ?? GUESTS.ruinas), 1.4),
  /** O urro: começa a luta */
  open: () => duel()?.cue(['intro'], ['m1a', 'm1b']),
  /** Uma forma tombou */
  fall: () => duel()?.cue(['break']),
  /** A forma seguinte se ergue */
  form: (n: 2 | 3) => duel()?.cue([], [`m${n}a`, `m${n}b`]),
  /** A morte dele; depois, a fase volta a tocar */
  end: () => duel()?.finish(),
};
const duel = () => (playing instanceof Duel ? playing : null);

/** Para medir: o que toca agora e o que está aberto */
export const musicReport = () => ({ playing: playing?.name ?? null, mood, shelf: shelfReport() });
