import type { ArmId, BladeId, GunId } from '../data/weapons';

// As miras: traço fino cor de osso, de contorno escuro; a cor da arma só aparece no que carrega. Cada uma é pintada a cada
// quadro numa chapa de pixels com o meio no ponteiro (quem a põe na tela é o Crosshair.ts).

const { PI, abs, atan2, cos, floor, hypot, max, min, round, sin } = Math;
const TAU = PI * 2;
/** Direita, baixo, esquerda e cima */
const [E, S, W, N] = [0, PI / 2, PI, -PI / 2];
const BONE = 0xf6f0e4;
const DIM = 0x8f8a94;
/** Lâmina que não alcança ninguém dali */
const IDLE = 0xb6afb2;
const GOLD = 0xf2c46a;
const OUTLINE = { color: [9, 8, 14], alpha: 0.82, corner: 0.6 } as const;

/** Lado da chapa (px do mundo) */
export const PLATE = 81;
const MID = (PLATE - 1) / 2;

export interface Sight {
  /** Cor da arma no nível dela */
  color: number;
  /** Relógio (ms) */
  t: number;
  /** Rumo do herói ao ponteiro (rad) */
  aim: number;
  /** Raio do espalhamento dos tiros na distância do ponteiro (px) */
  gap: number;
  /** Coice: 1 no tiro, some logo */
  kick: number;
  /** Recarga, 0 a 1 */
  ready: number;
  /** Calor da rajada, 0 a 1 */
  heat: number;
  /** Quanto já girou, um pouco a cada tiro (rad) */
  spin: number;
  /** Feixe ligado */
  firing: boolean;
  // ---------- lâmina e braço ----------
  /** Há alguém ao alcance da lâmina */
  near: boolean;
  /** Golpe carregado, 0 a 1 */
  charge: number;
  /** A fúria está cheia: o que carrega é o especial */
  fury: boolean;
  /** A lâmina foi arremessada e ainda não voltou */
  away: boolean;
  /** Quanto o braço já fecha em quem está na mira e ao alcance, 0 a 1 */
  grip: number;
  /** Quanto fecha em alguém aberto, pronto para a execução, 0 a 1 */
  open: number;
}

export const newSight = (): Sight => ({
  color: BONE,
  t: 0,
  aim: 0,
  gap: 0,
  kick: 0,
  ready: 1,
  heat: 0,
  spin: 0,
  firing: false,
  near: false,
  charge: 0,
  fury: false,
  away: false,
  grip: 0,
  open: 0,
});

/** Diferença entre dois ângulos, de -PI a PI */
function turn(a: number, b: number) {
  const d = (a - b) % TAU;
  return d > PI ? d - TAU : d < -PI ? d + TAU : d;
}

/** Distância e ângulo de cada pixel ao meio */
const FAR = new Float32Array(PLATE * PLATE);
const ANGLE = new Float32Array(PLATE * PLATE);
for (let k = 0; k < FAR.length; k++) {
  const [x, y] = [(k % PLATE) - MID, floor(k / PLATE) - MID];
  FAR[k] = hypot(x, y);
  ANGLE[k] = atan2(y, x);
}

export class Plate {
  private readonly ink = new Uint32Array(PLATE * PLATE);
  private readonly alpha = new Float32Array(PLATE * PLATE);

  clear() {
    this.alpha.fill(0);
  }

  dot(x: number, y: number, color: number, a = 1) {
    const [i, j] = [round(x) + MID, round(y) + MID];
    if (i < 1 || j < 1 || i >= PLATE - 1 || j >= PLATE - 1) return;
    const k = j * PLATE + i;
    if (a <= 0 || a < this.alpha[k]) return;
    this.ink[k] = color;
    this.alpha[k] = a;
  }
  line(x0: number, y0: number, x1: number, y1: number, color: number, a = 1) {
    const n = max(1, round(max(abs(x1 - x0), abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, color, a);
  }
  /** Traço no sentido do raio, a `aside` px dele */
  ray(angle: number, r0: number, r1: number, color: number, a = 1, aside = 0) {
    const [c, s] = [cos(angle), sin(angle)];
    this.line(c * r0 - s * aside, s * r0 + c * aside, c * r1 - s * aside, s * r1 + c * aside, color, a);
  }
  /** Traço atravessado no raio `angle`, a `r` px do meio, com `half` px para cada lado */
  bar(angle: number, r: number, half: number, color: number, a = 1) {
    const [c, s] = [cos(angle), sin(angle)];
    this.line(c * r + s * half, s * r - c * half, c * r - s * half, s * r + c * half, color, a);
  }
  /** Cunha cheia no sentido do raio, com meia largura que vai de `w0` (em r0) a `w1` (em r1) */
  wedge(angle: number, r0: number, r1: number, w0: number, w1: number, color: number, a = 1) {
    const [c, s] = [cos(angle), sin(angle)];
    const reach = Math.ceil(r1 + max(w0, w1));
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const along = x * c + y * s;
        const half = w0 + ((w1 - w0) * (along - r0)) / (r1 - r0);
        if (along > r0 - 0.5 && along < r1 + 0.5 && abs(y * c - x * s) < half + 0.5) this.dot(x, y, color, a);
      }
    }
  }
  /** Arco de raio r, de `mid - half` a `mid + half` (rad), com `w` px de grossura */
  arc(r: number, mid: number, half: number, color: number, a = 1, w = 1) {
    this.ring(r, w, color, a, half >= PI ? undefined : (angle) => abs(turn(angle, mid)) <= half);
  }
  /** Os pixels a até meia grossura do raio r em que `fits` aceita o ângulo */
  ring(r: number, w: number, color: number, a: number, fits?: (angle: number) => boolean) {
    const reach = min(MID - 1, Math.ceil(r + w));
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const k = (y + MID) * PLATE + x + MID;
        if (abs(FAR[k] - r) < w / 2 + 0.02 && (!fits || fits(ANGLE[k]))) this.dot(x, y, color, a);
      }
    }
  }

  /** Grava na imagem, com o contorno escuro em volta de tudo */
  stamp({ data }: ImageData) {
    const { ink, alpha } = this;
    for (let k = 0; k < alpha.length; k++) {
      const a = alpha[k];
      const o = k * 4;
      if (a > 0) {
        data[o] = ink[k] >> 16;
        data[o + 1] = (ink[k] >> 8) & 255;
        data[o + 2] = ink[k] & 255;
        data[o + 3] = a * 255;
        continue;
      }
      // Nada se pinta na borda da chapa: os vizinhos de fora caem na linha ao lado, vazia
      const sides = max(alpha[k - 1] || 0, alpha[k + 1] || 0, alpha[k - PLATE] || 0, alpha[k + PLATE] || 0);
      const corners = max(alpha[k - PLATE - 1] || 0, alpha[k - PLATE + 1] || 0, alpha[k + PLATE - 1] || 0, alpha[k + PLATE + 1] || 0);
      [data[o], data[o + 1], data[o + 2]] = OUTLINE.color;
      data[o + 3] = max(sides, corners * OUTLINE.corner) * OUTLINE.alpha * 255;
    }
  }
}

type Draw = (p: Plate, s: Sight) => void;
/** Aceso ou ainda por carregar */
const lit = (on: boolean) => [on ? BONE : DIM, on ? 1 : 0.55] as const;

// ---------- armas de fogo ----------
export const GUN_SIGHTS: Record<GunId, Draw> = {
  /** Três traços, que pulam com o coice */
  pistol(p, s) {
    const g = 5 + s.kick * 5;
    p.dot(0, 0, s.color);
    for (const a of [E, S, W]) p.ray(a, g, g + 4, BONE);
  },
  /** O círculo é onde o chumbo cai; os seis pedaços acendem na recarga */
  shotgun(p, s) {
    const r = max(8, s.gap) + s.kick * 5;
    p.dot(0, 0, BONE);
    for (let i = 0; i < 6; i++) p.arc(r, N + ((i + 0.5) * TAU) / 6, 0.36, ...lit(s.ready * 6 > i));
  },
  /** Dois canos, bem mais aberta; enche de baixo para cima */
  dshotgun(p, s) {
    const r = max(15, s.gap) + s.kick * 6;
    p.dot(-2, 0, BONE);
    p.dot(2, 0, BONE);
    for (const side of [E, W]) p.arc(r, side, 0.95, DIM, 0.5, 2);
    const level = (1 - 2 * s.ready) * 0.95;
    p.ring(r, 2, BONE, 1, (angle) => {
      const up = atan2(sin(angle), abs(cos(angle)));
      return abs(up) <= 0.95 && up >= level;
    });
  },
  /** Abre com a rajada e fecha quando o dedo sai */
  mg(p, s) {
    const g = 4 + s.gap * 0.6 + s.kick * 3 + s.heat * 4;
    p.dot(0, 0, s.heat > 0.6 ? s.color : BONE);
    for (const a of [E, S, W, N]) p.ray(a, g, g + 5, BONE);
  },
  /** Escada de queda: a granada cai abaixo do ponto */
  grenade(p, s) {
    const g = s.kick * 3;
    p.line(-6, 6 + g, 0, g, BONE);
    p.line(0, g, 6, 6 + g, BONE);
    p.dot(0, -4, s.color);
    [4, 3, 2].forEach((w, i) => {
      const on = s.ready * 3 > i;
      p.line(-w, 10 + i * 4 + g, w, 10 + i * 4 + g, on ? s.color : DIM, on ? 1 : 0.5);
    });
  },
  /** Os cantos fecham quando o próximo foguete está pronto */
  rocket(p, s) {
    const h = 9 + (1 - s.ready) * 6 + s.kick * 2;
    const on = s.ready >= 1;
    p.dot(0, 0, on ? s.color : BONE);
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        p.line(x * h, y * h, x * (h - 5), y * h, on ? BONE : DIM);
        p.line(x * h, y * h, x * h, y * (h - 5), on ? BONE : DIM);
      }
    }
  },
  /** Faísca enquanto o feixe está ligado */
  lightning(p, s) {
    const jolt = (n: number) => (s.firing ? sin(s.t * 0.09 + n * 2.3) * 2.2 : 0);
    p.dot(0, 0, s.color);
    for (const a of [N, S]) p.arc(8, a, 0.85, BONE);
    for (const x of [-1, 1]) {
      const bolt = [
        [8, 0],
        [11, -3 + jolt(x)],
        [13, 2 - jolt(x + 1)],
        [16, -1 + jolt(x + 3)],
      ];
      for (let i = 1; i < 4; i++) p.line(bolt[i - 1][0] * x, bolt[i - 1][1], bolt[i][0] * x, bolt[i][1], s.firing ? s.color : BONE);
    }
  },
  /** Os fios se juntam e o meio acende quando carrega */
  rail(p, s) {
    const on = s.ready >= 1;
    const g = 6 + (1 - s.ready) * 9;
    for (const a of [E, S, W, N]) {
      p.ray(a, g, 19 + (1 - s.ready) * 5.4, on ? BONE : DIM);
      p.ray(a, g, g + 1, on ? s.color : DIM);
    }
    if (on) p.arc(2, 0, PI, s.color);
    else p.dot(0, 0, DIM);
  },
  /** Gira a cada disparo */
  plasma(p, s) {
    const r = s.kick * 2;
    for (let i = 0; i < 3; i++) {
      const a = s.t * 0.0016 + s.spin + (i * TAU) / 3;
      p.arc(7.5 + r, a, 0.62, BONE);
      p.dot(cos(a) * (11 + r), sin(a) * (11 + r), s.color);
    }
    p.dot(0, 0, s.color);
  },
  /** Grande e lenta: um tiro só */
  disintegrator(p, s) {
    const r = 15 + s.kick * 6;
    for (let i = 0; i < 12; i++) p.arc(r, s.t * 0.0007 + (i * TAU) / 12, 0.16, i % 3 ? BONE : s.color, 1, 2);
    for (const a of [E, S, W, N]) {
      p.ray(a, 5, 9, s.color);
      p.bar(a, 8, 1, s.color);
    }
    p.dot(0, 0, BONE);
  },
};

// ---------- lâminas ----------
/** Vermelho da fúria */
const FURY = 0xff4a38;
/** O que carrega: a cor da lâmina, ou a da fúria; carregado, pisca */
const loaded = (s: Sight) => [s.fury ? FURY : s.color, s.charge >= 1 ? 0.75 + 0.25 * sin(s.t * 0.02) : 0.9] as const;

/** Apontam o golpe e acendem com alguém ao alcance; segurando o botão, a cor cresce até carregar */
export const BLADE_SIGHTS: Record<BladeId, Draw> = {
  /** Meia-lua larga */
  greatsword(p, s) {
    const ink = s.near ? BONE : IDLE;
    p.dot(0, 0, ink);
    p.arc(10, s.aim, 1.15, ink);
    p.arc(11, s.aim, 0.75, ink);
    p.arc(12, s.aim, 0.35, ink);
    p.ray(s.aim, -8, -5, ink);
    if (s.charge) p.arc(15, s.aim, 1.15 * s.charge, ...loaded(s), s.charge >= 1 ? 2 : 1);
  },
  /** Dois cortes que se cruzam */
  twins(p, s) {
    const ink = s.near ? BONE : IDLE;
    const [c, q] = [cos(s.aim), sin(s.aim)];
    const at = (r: number, aside: number) => [c * r - q * aside, q * r + c * aside] as const;
    p.dot(0, 0, ink);
    for (const side of [-1, 1]) {
      p.line(...at(5, -6 * side), ...at(15, 6 * side), ink);
      if (s.charge) p.line(...at(17, 7 * side), ...at(17 + 6 * s.charge, 7 * side), ...loaded(s));
    }
    p.ray(s.aim, -8, -5, ink);
  },
  /** A cabeça do malho, que se enche */
  maul(p, s) {
    const ink = s.near ? BONE : IDLE;
    p.dot(0, 0, ink);
    p.ray(s.aim, -8, -3, ink);
    if (s.charge) p.wedge(s.aim, 10, 12, 6 * s.charge, 6 * s.charge, ...loaded(s));
    for (const r of [9, 13]) p.bar(s.aim, r, 7, ink);
    for (const side of [-7, 7]) p.ray(s.aim, 9, 13, ink, 1, side);
  },
  /** Lança: estreita e comprida; carregada, a ponta quer sair */
  partisan(p, s) {
    const ink = s.near ? BONE : IDLE;
    const off = s.charge * 3;
    p.dot(0, 0, ink);
    p.ray(s.aim, -8, -5, ink);
    p.ray(s.aim, 4, 10, ink);
    p.wedge(s.aim, 13 + off, 19 + off, 2.6, 0, ...(s.charge ? loaded(s) : ([ink, 1] as const)));
  },
  /** Gancho aberto para o lado da mira; carregando, solta a corrente */
  scythe(p, s) {
    const ink = s.near ? BONE : IDLE;
    p.dot(0, 0, ink);
    for (let i = 0; i <= 44; i++) {
      const k = i / 44;
      const a = s.aim - 1.75 + k * 2.15;
      const r = 14 - k * k * 5;
      p.dot(cos(a) * r, sin(a) * r, ink);
      if (k > 0.2 && k < 0.8) p.dot(cos(a) * (r - 1), sin(a) * (r - 1), ink);
    }
    p.ray(s.aim - 1.75, 14, 17, ink);
    p.ray(s.aim + PI, 5, 8, ink);
    if (s.charge) for (let i = 0; i < floor(s.charge * 4 + 0.01); i++) p.ray(s.aim, 12 + i * 4, 14 + i * 4, ...loaded(s));
  },
  /** O disco e o arco do escudo; arremessado, sobra o vazio até ele voltar */
  roundel(p, s) {
    const ink = s.near && !s.away ? BONE : IDLE;
    p.dot(0, 0, ink);
    const g = s.t * (s.charge ? 0.012 : 0.0012);
    if (s.away) {
      for (let i = 0; i < 6; i++) p.arc(7, g + (i * TAU) / 6, 0.22, DIM, 0.7);
      return;
    }
    p.arc(7, 0, PI, ink);
    for (let i = 0; i < 4; i++) p.ray(g + (i * PI) / 2, 8, 9 + s.charge, ...(s.charge ? loaded(s) : ([ink, 1] as const)));
    p.arc(13, s.aim, 1.1, ink);
    if (s.charge) p.arc(14, s.aim, 1.1 * s.charge, ...loaded(s));
  },
};

// ---------- braço ----------
/** Carne: quem está na mira pode ser agarrado; vai fechando em volta do ponteiro */
export const ARM_SIGHTS: Record<ArmId, Draw> = {
  /** Três garras */
  claw(p, s) {
    const r = 23 - s.grip * 5;
    for (let i = 0; i < 3; i++) {
      const a = N + (i * TAU) / 3;
      for (let k = 0; k <= 20; k++) {
        const bend = a + 0.5 * (k / 20) ** 2;
        const out = r + 7 - k / 2;
        for (let w = 0; w <= (1 - k / 20) * 3; w++) p.dot(cos(bend) * out + sin(bend) * w, sin(bend) * out - cos(bend) * w, s.color, s.grip);
      }
    }
  },
  /** Dois laços */
  tentacle(p, s) {
    for (const from of [0, PI]) {
      for (let k = 0; k <= 40; k++) {
        const a = from + s.t * 0.002 + (k / 40) * 2.3;
        const r = 25 - s.grip * 4 - (k / 40) * 5;
        p.dot(cos(a) * r, sin(a) * r, s.color, s.grip * (0.45 + (k / 40) * 0.55));
      }
    }
  },
  /** Dentes em cima e embaixo */
  maw(p, s) {
    const r = 24 - s.grip * 5;
    for (const jaw of [N, S]) {
      p.arc(r + 3, jaw, 0.8, s.color, s.grip);
      for (let i = -2; i <= 2; i++) p.ray(jaw + i * 0.32, r + 2, r - (i % 2 ? 0 : 2), BONE, s.grip);
    }
  },
  /** Três gotas que escorrem e pingam */
  gland(p, s) {
    const r = 23 - s.grip * 4;
    for (let i = 0; i < 3; i++) {
      const a = N + (i * TAU) / 3;
      const fall = ((s.t * 0.0014 + i / 3) % 1) * 5;
      const [x, y] = [cos(a) * r, sin(a) * r + fall];
      for (let k = 0; k <= 9; k++) {
        const half = k < 4 ? k * 0.45 : 2.6 * sin(((9.6 - k) / 5.6) * (PI / 2));
        for (let w = -floor(half); w <= half; w++) p.dot(x + w, y - 5 + k, s.color, s.grip * (1 - fall * 0.12));
      }
    }
  },
};

/** Só um ponto: nada em mãos */
export const bare: Draw = (p) => p.dot(0, 0, BONE);

/** Alguém aberto ao alcance: quatro pontas de ouro fecham no meio (o próximo golpe executa) */
export const execution: Draw = (p, s) => {
  const r = 12 - s.open * 5 + sin(s.t * 0.014);
  for (const a of [PI / 4, (3 * PI) / 4, (-3 * PI) / 4, -PI / 4]) {
    p.ray(a, r, r + 5, GOLD, s.open);
    p.bar(a, r + 4, 2, GOLD, s.open);
  }
};
