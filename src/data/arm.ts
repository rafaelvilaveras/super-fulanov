import type { MonsterKind } from './monsters';
import type { ArmId } from './weapons';

// O braço da Abominação (Ato 2): números do Mk I; distâncias em px, tempos em ms, velocidades em px/s. Cada forma serve para
// uma coisa: a Garra puxa, rasga e escala; o Tentáculo segura e chicoteia de longe; a Bocarra engole e devolve; a Glândula
// corrói. Quem executa: entities/duel/ (flesh.ts a garra e devorar, tendril.ts, maw.ts com theft.ts, e acid.ts).

/** Entre chaves, o que muda com o aparelho em que se joga (controls/words.ts) */
export const ARM_HINTS: Record<ArmId, string> = {
  claw: '{braço}: agarra, rasga e se prende à parede',
  tentacle: '{braço}: arremessa, estrangula e chicoteia',
  maw: '{braço}: suga, engole e cospe o que roubou',
  gland: '{braço}: jato de ácido enquanto segurar',
};

/** Um toque só apara; segurando mais que isto, o braço age */
export const ARM_HOLD_MS = 140;
/** Cada nível alcança mais longe */
export const REACH_PER_LEVEL = 24;

export const CLAW = { range: 170, speed: 1500, near: 54, rip: { damage: 30, reach: 50, every: 360 }, tug: 10, cling: 34 };
export const TENTACLE = {
  range: 260, speed: 1700,
  /** Quem está preso gira a esta distância, no máximo a tantos rad/s, por este tempo */
  orbit: 84, turn: 9, hold: 3600,
  /** Girando a mais que isto, fere quem estiver no caminho; solto, voa a `hurl` */
  from: 230, bruise: 16, hurl: 640,
  /** O pesado, ele estrangula: um aperto a cada tanto, até o fim, que o deixa aberto; larga se ele se afastar demais, e só volta a pegar o mesmo depois de `again` */
  coil: { damage: 14, every: 260, ms: 2100, daze: 1600, slack: 46, again: 6000 },
  /** Chicotada em linha: a ponta (os últimos `tip` px) estala mais forte */
  lash: { damage: 26, crack: 1.7, tip: 56, windup: 90, out: 150, back: 170, wide: 8, push: 170 },
  /** Pendurado no teto: quanto do caminho a corda encurta, o embalo de A e D (px/s²), o mais depressa que balança e o pulo que dá ao soltar */
  hang: { from: 32, least: 48, tug: 0.9, push: 560, top: 640, hop: 330 },
};
export const MAW = {
  reach: 66, damage: 34,
  /** Com menos vida que esta fração, engole */
  swallow: 0.4,
  /** Sucção: alcance, meia abertura do vento (graus), força perto e longe da boca, e de quanto em quanto morde quem chegou */
  suck: { range: 210, spread: 24, pull: [520, 230], every: 400 },
  /** Quem foi engolido rende tantas cuspidas do golpe dele; quem não ensina nada (e cada tiro engolido) vira osso */
  charges: 3, bones: 3, maxBones: 6,
  spit: { count: 9, damage: 13, range: 340, speed: 620, spread: 13 },
};
export const GLAND = {
  /** O jato: quanto a bolsa incha antes, velocidade, queda, quanto dura no ar e uma gota a cada tanto */
  swell: 90, speed: 700, gravity: 780, life: 760, every: 13, wobble: 1.7,
  /** Cada gota encharca por mais tanto; encharcado, perde perto de `damage` a cada `tick` (de 0,75 a 1,5 vez), até secar */
  soak: 85, most: 4000, damage: 8, tick: 250,
  /** Debaixo do jato, estremece de tanto em tanto, e ele o empurra */
  flinch: { every: 460, push: 320 },
  /** De quem já está ensopado até esta fração do máximo, esta parte das gotas respinga em quem vem atrás */
  pass: { from: 0.4, odds: 0.5 },
  /** A lâmina entra mais fundo em quem está encharcado */
  soften: 1.25,
  /** Poças: quanto duram e até que largura crescem; pisar nelas encharca */
  pool: { ms: 4200, wide: 60, most: 10 },
};
/** Monstro arremessado: dano em quem acerta e nele mesmo ao bater */
export const HURL = { damage: 34, self: 14 };
/** Devorar quem está aberto (qualquer forma): a vida que volta. Quem ainda tem mais vida que `whole` só perde um pedaço */
export const DEVOUR = { reach: 100, whole: 170, wholeShare: 0.4, bite: 140, heal: 20, chunkHeal: 10 };

/** Fome (0 a 100): o que cada uso custa e o que a comida tira. Cheia, morde a vida dele até comer ou cansar */
export const HUNGER = {
  max: 100, decay: 2,
  grab: 6, rip: 4, tentacle: 8, lash: 6, bite: 5, bones: 5, stolen: 6,
  /** Por segundo: preso na parede, pendurado, sugando e cuspindo ácido */
  clingPerSec: 8, hangPerSec: 7, suckPerSec: 9, sprayPerSec: 16,
  meal: 60, chunk: 30,
  /** De quanto em quanto morde, quanto da vida máxima, até que fração dela, e depois de quantas mordidas cansa */
  gnaw: { every: 1200, share: 0.04, floor: 0.25, bites: 5, after: 60 },
};

/** O golpe que cada monstro engolido deixa na Bocarra */
export const STOLEN: Partial<Record<MonsterKind, { name: string; hint: string }>> = {
  drowned: { name: 'Bola de ferro', hint: 'Varre tudo à frente' },
  crab: { name: 'Badalada', hint: 'Atordoa em volta' },
  jelly: { name: 'Choque', hint: 'Salta de um para o outro' },
  eel: { name: 'Bote elétrico', hint: 'Atravessa quem estiver no caminho' },
  barnacle: { name: 'Espinhos', hint: 'Um leque que voa longe' },
  banshee: { name: 'Grito', hint: 'Empurra e desfaz os tiros' },
  angler: { name: 'Mandíbula', hint: 'Uma mordida enorme' },
};
export const THEFT = {
  ball: { damage: 70, reach: 112, push: 760 },
  toll: { damage: 24, r: 140, daze: 1300 },
  shock: { damage: 38, reach: 190, jump: 150, targets: 5, daze: 350 },
  bolt: { damage: 55, distance: 200, ms: 225 },
  spines: { damage: 26, count: 5, spread: 0.42 },
  scream: { damage: 28, reach: 210, push: 1200, daze: 300 },
  jaw: { damage: 140, reach: 92 },
};
