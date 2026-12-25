// Dificuldade da campanha. A vida dos monstros é a mesma nos três níveis, e todo golpe se anuncia do mesmo jeito: o que muda é
// quanto eles descansam, quantos vêm juntos, o que percebem, quanto o golpe tira e quanta munição deixam. O FÁCIL é o jogo como
// está em monsters.ts, instincts.ts, bosses.ts e items.ts; os outros níveis mexem nesses números a partir daqui.

export const DIFFICULTIES = ['easy', 'hard', 'pedro'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export interface Rules {
  name: string;
  /** O que esperar dele, na hora de escolher */
  line: string;
  /** A folga entre dois ataques, vezes isto */
  rest: number;
  /** A dos chefes, que é a hora de bater neles */
  bossRest: number;
  /** O preparo dos golpes vezes isto, sem passar do mais curto que uma pessoa consegue ver (QUICKEST_MS em Enemy.ts) */
  windup: number;
  /** Emendar outro golpe: quanto do que falta para a certeza (0 a 1) */
  combo: number;
  /** Velocidade de quem caça, vezes isto (os saltos são os mesmos) */
  pace: number;
  /** Quanto o monstro demora a reagir quando vê o jogador, vezes isto */
  startle: number;
  /** Até onde ele vê, ouve e persegue, vezes isto */
  senses: number;
  /** Quantos atacam ao mesmo tempo, de longe (`shot`), de perto (`strike`) e ao todo: os outros encostam e esperam a vez */
  turns: { shot: number; strike: number; all: number };
  /** Entre o começo de um ataque e o de outro monstro passa ao menos isto (ms): vêm em sequência, não num bolo só */
  beat: { shot: number; strike: number };
  /** Quanto da corrida do jogador entra na conta de quem mira, além do que cada monstro já adivinha (0 a 1) */
  foresight: number;
  /** De cada cuspida do Cuspidor, a parte que ele quer acertar */
  spit: number;
  /** Os chefes se enfurecem com esta fração a mais da vida */
  fury: number;
  /** O que cada golpe tira do jogador, vezes isto */
  harm: number;
  /** A trégua depois de um golpe (nada o fere por um instante), vezes isto */
  mercy: number;
  /** Quanta munição vem num objeto quebrado: entre estes dois números */
  scraps: readonly [number, number];
  /** Do que os monstros derrubam de munição, fúria e carne, a parte que cai */
  spoils: number;
}

export const RULES: Record<Difficulty, Rules> = {
  easy: {
    name: 'FÁCIL',
    line: 'Os monstros dão tempo para respirar.',
    rest: 1,
    bossRest: 1,
    windup: 1,
    combo: 0,
    pace: 1,
    startle: 1,
    senses: 1,
    turns: { shot: 2, strike: 2, all: 3 },
    beat: { shot: 900, strike: 450 },
    foresight: 0,
    spit: 0.75,
    fury: 0,
    harm: 1,
    mercy: 1,
    scraps: [2, 3],
    spoils: 1,
  },
  hard: {
    name: 'DIFÍCIL',
    line: 'Mais golpes, mais fortes, e menos munição.',
    rest: 0.6,
    bossRest: 0.75,
    windup: 0.85,
    combo: 0.2,
    pace: 1.08,
    startle: 0.7,
    senses: 1.15,
    turns: { shot: 2, strike: 3, all: 4 },
    beat: { shot: 600, strike: 300 },
    foresight: 0.35,
    spit: 0.8,
    fury: 0.2,
    harm: 1.25,
    mercy: 0.8,
    scraps: [1, 2],
    spoils: 0.7,
  },
  pedro: {
    name: 'PEDRO',
    line: 'Sem descanso, sem perdão e quase sem munição.',
    rest: 0.28,
    bossRest: 0.5,
    windup: 0.7,
    combo: 0.5,
    pace: 1.2,
    startle: 0.4,
    senses: 1.35,
    turns: { shot: 3, strike: 4, all: 6 },
    beat: { shot: 300, strike: 150 },
    foresight: 0.75,
    spit: 0.88,
    fury: 0.4,
    harm: 1.6,
    mercy: 0.45,
    scraps: [1, 1],
    spoils: 0.5,
  },
};
