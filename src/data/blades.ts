import type { BladeId } from './weapons';

// Golpes das lâminas do Ato 2. Ângulos em graus a partir da mira (0 = para onde ela aponta, negativo = para cima, com o
// herói olhando para a direita); tempos em ms; distâncias em px a partir do ombro; dano do Mk I. Quem os executa é o
// entities/duel/ (Duelist.ts os cortes, steel.ts os carregados e os de fúria).

export interface Cut {
  /** Por onde a lâmina passa; na estocada (`stab`), vai reto em `from` */
  from: number;
  to: number;
  stab?: boolean;
  /** Preparo, corte e quanto segura no fim (a partir daí já dá para emendar o próximo) */
  windup: number;
  ms: number;
  hold: number;
  damage: number;
  reach: number;
  /** Empurrão para longe (negativo: puxa) e para cima (px/s) */
  push: number;
  lift?: number;
  /** Passo à frente junto com o corte (px/s) */
  step?: number;
  /** Golpe fundo: faz cambalear, treme mais e parte ao meio quem morre */
  deep?: boolean;
}

/** O som de um corte passando: um por lâmina, e o golpe leve de quem apara (receitas em audio/sounds/duel.ts) */
export type BladeVoice = 'mid' | 'twin' | 'heavy' | 'thrust' | 'reap' | 'saw' | 'light';

export interface BladeDef {
  /** Em repouso: ângulo da lâmina e da mão que a segura */
  rest: [blade: number, hand: number];
  cuts: Cut[];
  /** Quanto o peso dela segura quem ataca andando (fração da velocidade) */
  pace: number;
  /** Quebra casca, sino e escudo */
  crush?: boolean;
  /** Cada corte deixa mais uma ferida sangrando (BLEED) */
  bleeds?: boolean;
  /** Fora dos golpes, segura os tiros que vêm de frente */
  guards?: boolean;
  voice: BladeVoice;
  /** O que ela faz, no aviso de quando é achada */
  hint: string;
}

export const BLADES: Record<BladeId, BladeDef> = {
  greatsword: {
    rest: [62, 58], pace: 0.55, voice: 'mid', hint: 'Três cortes largos. Segure: giro',
    cuts: [
      { from: -135, to: 48, windup: 80, ms: 150, hold: 110, damage: 26, reach: 58, push: 420, step: 120 },
      { from: 70, to: -112, windup: 70, ms: 150, hold: 110, damage: 26, reach: 58, push: 420, step: 120 },
      { from: -165, to: 62, windup: 130, ms: 170, hold: 220, damage: 44, reach: 64, push: 820, step: 200, deep: true },
    ],
  },
  twins: {
    rest: [50, 40], pace: 0.8, bleeds: true, voice: 'twin', hint: 'Sete cortes que fazem sangrar. Segure: atravessa',
    cuts: [
      { from: -85, to: 50, windup: 34, ms: 80, hold: 36, damage: 9, reach: 42, push: 180, step: 70 },
      { from: 60, to: -75, windup: 30, ms: 80, hold: 36, damage: 9, reach: 42, push: 180, step: 70 },
      { from: -105, to: 40, windup: 30, ms: 80, hold: 36, damage: 9, reach: 42, push: 180, step: 70 },
      { from: 55, to: -95, windup: 30, ms: 80, hold: 36, damage: 9, reach: 42, push: 180, step: 70 },
      { from: -65, to: 65, windup: 30, ms: 80, hold: 36, damage: 9, reach: 42, push: 180, step: 70 },
      { from: 75, to: -105, windup: 30, ms: 80, hold: 60, damage: 9, reach: 42, push: 180, step: 70 },
      { from: -145, to: 75, windup: 80, ms: 110, hold: 190, damage: 15, reach: 46, push: 520, step: 170, deep: true },
    ],
  },
  maul: {
    rest: [-62, 24], pace: 0.4, crush: true, voice: 'heavy', hint: 'Quebra casca e parede. Segure: racha o chão',
    cuts: [
      { from: -150, to: 50, windup: 190, ms: 180, hold: 190, damage: 48, reach: 54, push: 760, step: 130, deep: true },
      { from: 66, to: -140, windup: 150, ms: 180, hold: 260, damage: 62, reach: 54, push: 520, lift: 430, step: 130, deep: true },
    ],
  },
  partisan: {
    rest: [-6, 30], pace: 0.6, voice: 'thrust', hint: 'Estoca de longe. Segure: arremessa',
    cuts: [
      { from: 0, to: 0, stab: true, windup: 80, ms: 90, hold: 90, damage: 20, reach: 88, push: 300, step: 70 },
      { from: -4, to: -4, stab: true, windup: 80, ms: 90, hold: 90, damage: 20, reach: 88, push: 300, step: 70 },
      { from: 0, to: 0, stab: true, windup: 130, ms: 100, hold: 210, damage: 32, reach: 98, push: 760, step: 260, deep: true },
    ],
  },
  scythe: {
    rest: [-40, 30], pace: 0.55, voice: 'reap', hint: 'Corta longe e no alto. Segure: corrente que puxa',
    cuts: [
      { from: -140, to: 60, windup: 110, ms: 180, hold: 120, damage: 22, reach: 78, push: -260, step: 60 },
      { from: 75, to: -130, windup: 100, ms: 180, hold: 120, damage: 22, reach: 78, push: -260, step: 60 },
      { from: -175, to: 80, windup: 150, ms: 200, hold: 230, damage: 36, reach: 84, push: -420, step: 120, deep: true },
    ],
  },
  roundel: {
    rest: [0, 20], pace: 0.8, guards: true, voice: 'saw', hint: 'Segura os tiros de frente. Segure: arremessa',
    cuts: [
      { from: -90, to: 30, windup: 50, ms: 110, hold: 80, damage: 15, reach: 44, push: 260, step: 90 },
      { from: 45, to: -80, windup: 50, ms: 110, hold: 80, damage: 15, reach: 44, push: 260, step: 90 },
      { from: 0, to: 0, stab: true, windup: 100, ms: 90, hold: 170, damage: 26, reach: 48, push: 980, step: 280, deep: true },
    ],
  },
};

/** Segurar o botão: quanto leva para carregar, e a fúria que o golpe especial gasta (a barra inteira) */
export const CHARGE_MS = 440;
export const FURY_MAX = 100;
/** Fúria por acerto (golpes pequenos rendem na proporção do dano), por morte, por aparada e por execução */
export const FURY = { perDamage: 0.28, min: 2, max: 9, kill: 14, parry: 14, execute: 20 };

/** Golpes carregados e de fúria (arts.ts). Quem leva o corpo dele não passa de 900 px/s: mais que isso, a física atravessa o piso */
export const SPIN = { damage: 50, reach: 68, ms: 300 };
export const WAVE = { damage: 110, speed: 640, range: 560, r: 32 };
export const PASS = { damage: 40, distance: 170, ms: 190, wounds: 2 };
export const DANCE = { damage: 14, hits: 10, r: 76, ms: 1100 };
export const QUAKE = { damage: 45, from: 24, to: 165, toss: 470, wall: 72 };
/** Num golpe comum, o Malho derruba a parede rachada em que bate, até esta distância (px) */
export const SMASH = 56;
export const METEOR = { damage: 120, r: 120, rise: 640, fall: 880, toss: 520 };
export const JAVELIN = { damage: 55, range: 340, speed: 900 };
export const RAIN = { damage: 40, count: 9, spread: 250 };
export const HOOK = { damage: 25, range: 230, speed: 1100, daze: 700 };
export const WHIRL = { damage: 12, r: 94, ms: 1600, every: 120 };
export const DISCUS = { damage: 38, targets: 3, range: 250, speed: 620 };
export const RAM = { damage: 90, speed: 400, ms: 850 };
/** No ar, mirando para baixo: a lâmina crava e ele quica no que acertou */
export const PLUNGE = { from: 55, damage: 34, speed: 660, bounce: 540, land: { damage: 22, r: 46 } };
/** Feridas das Degoladoras: dano por segundo de cada uma, quantas somam e quanto duram (ms) */
export const BLEED = { dps: 3, max: 5, ms: 4000 };

/** Aparar: janela, espera até a próxima se errar, e a parada no acerto (ms) */
export const PARRY = { window: 250, rest: 420, freeze: 130, grace: 260 };
/** Execução de quem está aberto: até onde alcança (px), dano (chefe leva menos), vida que devolve */
export const EXECUTE = { reach: 100, damage: 170, boss: 160, heal: 12 };
