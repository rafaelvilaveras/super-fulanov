import type { MonsterKind } from './monsters';
import type { ArmId } from './weapons';

// O braço da Abominação (Ato 2): números do Mk I; distâncias em px, tempos em ms. Quem executa é o entities/duel/flesh.ts.

export const ARM_HINTS: Record<ArmId, string> = {
  claw: 'Botão direito: agarra, rasga e se prende à parede',
  tentacle: 'Botão direito: gira quem pegou; soltar arremessa',
  maw: 'Botão direito: engole o ferido e cospe os ossos',
  stolen: 'Botão direito: o golpe do último devorado',
};

/** Um toque só apara; segurando mais que isto, o braço age */
export const ARM_HOLD_MS = 140;
/** Cada nível alcança mais longe */
export const REACH_PER_LEVEL = 24;

export const CLAW = { range: 170, speed: 1500, near: 54, rip: { damage: 30, reach: 50, every: 360 }, tug: 10, cling: 34 };
export const TENTACLE = {
  range: 260, speed: 1700, grip: 24,
  /** Quem está preso gira a esta distância, no máximo a tantos rad/s, por este tempo */
  orbit: 84, turn: 9, hold: 3600,
  /** Batendo em alguém ou na rocha a mais que isto (px/s) */
  from: 230, slam: 18, bruise: 16,
  hurl: 640,
};
export const MAW = { reach: 66, damage: 34, swallow: 0.4, bones: 3, maxBones: 6, spit: { count: 9, damage: 13, range: 340, speed: 620, spread: 13 } };
/** Monstro arremessado: dano em quem acerta e nele mesmo ao bater */
export const HURL = { damage: 34, self: 14 };
/** Devorar quem está aberto (qualquer forma): a vida que volta. Quem ainda tem mais vida que `whole` só perde um pedaço */
export const DEVOUR = { reach: 100, whole: 170, wholeShare: 0.4, bite: 140, heal: 20, chunkHeal: 10 };

/** Fome (0 a 100): o que cada uso custa e o que a comida tira. Cheia, morde a vida dele até comer ou cansar */
export const HUNGER = {
  max: 100, decay: 2,
  grab: 6, rip: 4, tentacle: 8, bite: 5, bones: 6, stolen: 14, clingPerSec: 8,
  meal: 60, chunk: 30,
  /** De quanto em quanto morde, quanto da vida máxima, até que fração dela, e depois de quantas mordidas cansa */
  gnaw: { every: 1200, share: 0.04, floor: 0.25, bites: 5, after: 60 },
};

/** Golpe que cada monstro devorado ensina (forma "Poder roubado") */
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
  ball: { damage: 58, reach: 112, push: 760 },
  toll: { damage: 12, r: 140, daze: 1200 },
  shock: { damage: 30, reach: 190, jump: 150, targets: 5, daze: 350 },
  bolt: { damage: 45, distance: 200, ms: 225 },
  spines: { damage: 22, count: 5, spread: 0.42 },
  scream: { damage: 16, reach: 210, push: 1200, daze: 300 },
  jaw: { damage: 120, reach: 92 },
};
