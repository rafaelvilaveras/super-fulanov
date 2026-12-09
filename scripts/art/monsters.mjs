// Monstros (olhando para a direita) no estilo volumétrico "realista sujo" (volume.mjs), coerentes
// com os personagens. Tamanho dos quadros e ordem das animações batem com src/art/sprites.ts e anims.ts.
import { canvas, down, ramp, up } from './volume.mjs';

const MATS = {
  flesh: ramp(0x8a5a52, { sat: 0.7 }),
  pale: ramp(0xb8a482, { sat: 0.6 }),
  rot: ramp(0x66745a, { sat: 0.7 }),
  bone: ramp(0xc8bea0, { sat: 0.5 }),
  metal: ramp(0x5a5f68, { spread: 1.1 }),
  maw: ramp(0x3a1014, { sat: 0.8 }),
  eye: ramp(0xd8cfb4, { sat: 0.4 }),
  acid: ramp(0x7ab83a, { sat: 0.9 }),
  membrane: ramp(0x5a3a3a, { sat: 0.6 }),
  leather: ramp(0x4e3a2c, { sat: 0.6 }),
  tunic: ramp(0x4a4038, { sat: 0.5 }),
  robe: ramp(0x2e2438, { sat: 0.6 }),
  wood: ramp(0x6a4a2a),
  copper: ramp(0xa06a36),
  steel: ramp(0x8a909a),
  shield: ramp(0x5a3a2a, { sat: 0.6 }),
  arcane: ramp(0x9a6aff),
};
const DARK = 0x150c0e;
const PUS = 0xc8d06a;
const VEIN = 0x4a2440;
const GLOW = 0xffd24a;

const frame = (w, h, paint) => {
  const c = canvas(w, h);
  paint(c);
  return c.finish(MATS);
};

// ---------- Larva Pútrida (48×48): 0-1 rastejando, 2 bote ----------
function larva(i) {
  return frame(48, 48, (c) => {
    const lunge = i === 2;
    const st = lunge ? 2 : 0;
    for (let k = 0; k < 4; k++) {
      const cx = 9 + k * (8 + st);
      const cy = 41 - ((k + i) % 2) - (lunge ? k * 0.8 : 0);
      c.blob(cx, cy, 5.5, k === 0 ? 4 : 5, 'pale');
      c.line([cx - 5, cy - 3], [cx - 5, cy + 3], 0x6a5a44);
      c.dot(cx, cy - 4, PUS);
      c.limb([cx - 2, cy + 4], [cx - 3, cy + 6.5], 0.7, 'flesh');
    }
    const hx = 40 + (lunge ? 6 : 0);
    const hy = 39 - (lunge ? 3 : 0);
    c.blob(hx, hy, 6.5, 6.5, 'pale');
    c.blob(hx + 3, hy, lunge ? 4 : 3, lunge ? 4 : 3, 'maw');
    for (let a = 0; a < 6; a++) c.dot(hx + 3 + Math.cos((a / 6) * Math.PI * 2) * 3.2, hy + Math.sin((a / 6) * Math.PI * 2) * 3.2, 0xe8dcc0);
    if (lunge) c.limb([hx + 4, hy + 4], [hx + 4, hy + 8], 0.6, 'acid');
  });
}

// ---------- Carniçal (48×48): 0-1 correndo, 2 salto, 3 parado ----------
function ghoul(i) {
  return frame(48, 48, (c) => {
    const leap = i === 2;
    const idle = i === 3;
    const hip = [21, leap ? 24 : 29];
    const lean = 40;
    const neck = up(hip, 13, lean);
    const legs = leap
      ? [{ t: -20, k: 70 }, { t: 40, k: 90 }]
      : idle
        ? [{ t: -6, k: 15 }, { t: 6, k: 15 }]
        : i === 0
          ? [{ t: -28, k: 10 }, { t: 30, k: 40 }]
          : [{ t: 25, k: 60 }, { t: -20, k: 10 }];
    const leg = ({ t, k }) => {
      const knee = down(hip, 9.5, t);
      return [knee, down(knee, 9.5, t - k)];
    };
    const [bk, ba] = leg(legs[0]);
    c.limb(hip, bk, 1.6, 'rot');
    c.limb(bk, ba, 1.4, 'rot');
    c.tube(hip, neck, [3, 2.6, 3.4, 3.2], 'rot');
    for (let r = 0; r < 3; r++) c.line(up(hip, 5 + r * 2.5, lean - 4), up(hip, 5 + r * 2.5, lean + 40), 0x2c3326);
    const [fk, fa] = leg(legs[1]);
    c.limb(hip, fk, 1.7, 'rot');
    c.limb(fk, fa, 1.5, 'rot');
    const head = up(neck, 3.5, lean + 30);
    c.blob(head[0], head[1], 3.4, 3, 'rot');
    c.line([head[0] + 1.5, head[1] + 1.6], [head[0] + 3.5, head[1] + 1.6], DARK);
    c.dot(head[0] + 2, head[1] - 0.6, GLOW);
    const shoulder = up(hip, 11, lean);
    const reach = leap ? -60 : idle ? 20 : i === 0 ? -35 : 25;
    const elbow = down(shoulder, 7, reach);
    const hand = down(elbow, 7, reach - 25);
    c.limb(shoulder, elbow, 1.4, 'rot');
    c.limb(elbow, hand, 1.2, 'rot');
    for (const o of [-1.2, 0, 1.2]) c.limb(hand, [hand[0] + 2.8, hand[1] + 1.5 + o], 0.5, 'bone');
  });
}

// ---------- Cuspidor (48×48): 0-1 pulsando, 2 cuspindo ----------
function spitter(i) {
  return frame(48, 48, (c) => {
    const spit = i === 2;
    const pulse = i === 1 ? 1 : 0;
    c.limb([16, 38], [15, 46], 2.4, 'flesh');
    c.limb([28, 38], [30, 46], 2.4, 'flesh');
    c.blob(22, 30, 13 + pulse, 11 + pulse, 'flesh');
    c.blob(34, 21, 6.5, 5.5, 'flesh');
    for (const pts of [[[12, 26], [16, 30], [14, 36]], [[26, 22], [24, 30], [28, 36]]])
      for (let k = 1; k < pts.length; k++) c.line(pts[k - 1], pts[k], VEIN);
    for (const [x, y] of [[14, 24], [20, 34], [27, 28], [11, 32], [30, 36]]) c.blob(x, y, 1.4, 1.4, 'acid');
    if (spit) {
      c.blob(39, 22, 4, 3.5, 'maw');
      c.blob(40, 22, 2.2, 1.8, 'acid');
      c.limb([43, 22], [46, 21], 0.9, 'acid');
    } else {
      c.blob(39, 23, 2.8, 1.4, 'maw');
      c.limb([39, 25], [39, 28 + pulse], 0.5, 'acid');
    }
    c.dot(34, 18, GLOW);
    c.dot(35, 18, GLOW);
  });
}

// ---------- Carcaça Alada (48×48): 0-2 batendo asas, 3 mergulho ----------
function carcass(i) {
  return frame(48, 48, (c) => {
    const dive = i === 3;
    const tips = [[[6, 4], [26, 6]], [[2, 18], [40, 14]], [[6, 36], [30, 38]]];
    const [back, front] = dive ? [[6, 28], [12, 32]] : tips[i];
    const wing = (tip, mat, root) => {
      for (let k = 0; k <= 4; k++) {
        const t = k / 4;
        c.limb(root, [tip[0] + (root[0] - 4 - tip[0]) * t * 0.6, tip[1] + (root[1] + 6 - tip[1]) * t], 1.3, mat);
      }
      c.limb(root, tip, 0.6, 'bone');
    };
    wing(back, 'membrane', [20, 20]);
    c.blob(22, 24, 7.5, 5.5, 'bone');
    for (const x of [18, 21, 24]) c.line([x, 21], [x, 27], DARK);
    c.limb([14, 24], [8, 26], 1, 'bone');
    c.blob(32, 20, 4.5, 4, 'bone');
    c.dot(33, 19, GLOW);
    c.limb([35.5, 21.5], [40, 23], 0.9, 'bone');
    if (!dive) wing(front, 'membrane', [22, 19]);
    else c.limb([22, 19], front, 1.4, 'membrane');
  });
}

// ---------- Brutamontes (64×64): 0-1 andando, 2 preparando, 3 investida, 4 tonto ----------
function brute(i) {
  return frame(64, 64, (c) => {
    const walk = i <= 1 ? (i === 0 ? 2 : -2) : 0;
    const lean = i === 3 ? 4 : i === 2 ? -3 : 0;
    c.limb([24, 50], [22 + walk, 61], 3.4, 'flesh');
    c.limb([36, 50], [38 - walk, 61], 3.4, 'flesh');
    c.limb([20, 30], [16, 40], 2.8, 'flesh');
    c.limb([16, 40], [14 - walk, 48], 2.6, 'flesh');
    c.blob(30 + lean / 2, 37, 15, 14, 'flesh');
    c.blob(30 + lean, 25, 13, 7.5, 'flesh');
    for (let k = 0; k < 8; k++) c.dot(18 + k * 3, 30 + k * 2, 0x3a2a22); // corrente
    for (let k = 0; k < 4; k++) c.dot(24 + k * 4, 44 - (k % 2), 0x8a1018); // costura
    const hx = 42 + lean;
    const hy = 19 + (i === 4 ? 2 : 0);
    c.blob(hx, hy, 5.5, 5.5, 'flesh');
    c.tube([hx + 2, hy + 4], [hx + 2, hy - 4], [3.4, 3.6], 'metal');
    c.line([hx + 1, hy - 0.5], [hx + 4.5, hy - 0.5], i === 4 ? 0x2f3440 : GLOW);
    const fist = i === 2 ? [44, 12] : i === 3 ? [54, 34] : [48 + walk, 44];
    c.limb([40 + lean, 28], [46 + lean / 2, 34], 3, 'flesh');
    c.limb([46 + lean / 2, 34], fist, 2.8, 'flesh');
    c.blob(fist[0], fist[1] + 1, 4.5, 4.5, 'flesh');
    if (i === 4) for (const [x, y] of [[36, 6], [44, 4], [50, 8]]) c.dot(x, y, GLOW);
  });
}

// ---------- A Abominação (128×112): 0-1 parada, 2 vômito, 3 erguendo o tentáculo, 4 pancada ----------
function abomination(i) {
  return frame(128, 112, (c) => {
    const breathe = i === 1 ? 2 : 0;
    c.blob(44, 104, 12, 7, 'flesh');
    c.blob(84, 104, 12, 7, 'flesh');
    c.limb([24, 70], [8, 92], 4.6, 'flesh');
    c.limb([8, 92], [12, 106], 4, 'flesh');
    c.blob(64, 72 + breathe / 2, 45, 35 + breathe / 2, 'flesh');
    c.blob(36, 52, 17, 15, 'flesh');
    c.blob(92, 52, 19, 17, 'flesh');
    c.blob(64, 40 - breathe, 21, 17, 'flesh');
    for (const pts of [[[30, 60], [40, 74], [34, 90]], [[96, 64], [88, 78], [98, 92]], [[60, 28], [66, 40], [58, 52]]])
      for (let k = 1; k < pts.length; k++) c.line(pts[k - 1], pts[k], VEIN);
    for (const [x, y, r] of [[22, 66, 2.6], [104, 74, 3], [48, 92, 2.2], [86, 90, 2.2], [74, 30, 1.8]]) c.blob(x, y, r, r, 'acid');
    for (const [x, y, r] of [[50, 44, 5], [78, 42, 6], [64, 58, 4], [98, 56, 4], [32, 60, 4], [86, 26, 3]]) {
      c.blob(x, y, r, r, 'eye');
      c.blob(x + (i === 1 ? 1 : 0), y, r * 0.55, r * 0.55, 'acid');
      c.dot(x + (i === 1 ? 1 : 0), y, DARK);
    }
    const open = i === 2 ? 16 : i === 4 ? 12 : 9;
    c.blob(64, 82, 24, open, 'maw');
    for (let t = 0; t < 8; t++) {
      const x = 45 + t * 6;
      c.limb([x, 82 - open + 1.5], [x + 1, 82 - open + 5], 1, 'bone');
      c.limb([x + 3, 82 + open - 1.5], [x + 2, 82 + open - 5], 1, 'bone');
    }
    if (i === 2) c.blob(64, 86, 12, 6, 'acid');
    const right = i === 3 ? [[104, 66], [120, 40], [112, 14]] : i === 4 ? [[104, 70], [122, 96], [126, 108]] : [[104, 70], [120, 94], [116, 106]];
    c.limb(right[0], right[1], 5, 'flesh');
    c.limb(right[1], right[2], 4.4, 'flesh');
    const [tx, ty] = right[2];
    for (const o of [-4, 0, 4]) c.limb([tx, ty], [tx + o, ty + (i === 3 ? -6 : 5)], 1, 'bone');
  });
}


// ---------- Mortos armados (48×48): 0-1 andando, 2 atirando, 3 parado ----------
// Mesmo corpo de cadáver de soldado; muda a arma e a roupa. Arma na altura do ombro, apontando para a frente.
function undead(i, { gun, cloth, helmet = false }) {
  return frame(48, 48, (c) => {
    const fire = i === 2;
    const hip = [20, 30];
    const lean = fire ? 4 : 9;
    const neck = up(hip, 13, lean);
    const legs = i === 0 ? [{ t: -22, k: 14 }, { t: 20, k: 30 }] : i === 1 ? [{ t: 16, k: 32 }, { t: -16, k: 10 }] : [{ t: -7, k: 10 }, { t: 9, k: 10 }];
    const leg = ({ t, k }) => {
      const knee = down(hip, 8.5, t);
      return [knee, down(knee, 8.5, t - k)];
    };
    const [bk, ba] = leg(legs[0]);
    c.limb(hip, bk, 1.9, cloth);
    c.limb(bk, ba, 1.6, 'rot');
    c.blob(ba[0] + 1, ba[1], 2.2, 1.3, 'leather');
    c.tube(hip, neck, [3.6, 3.1, 3.7], cloth);
    c.line(up(hip, 1.5, lean - 60), up(hip, 1.5, lean + 60), 0x2a2018); // cinto
    for (let r = 0; r < 3; r++) c.dot(...up(hip, 5 + r * 3, lean - 20), 0x2a1a14); // rasgos
    const [fk, fa] = leg(legs[1]);
    c.limb(hip, fk, 2, cloth);
    c.limb(fk, fa, 1.7, 'rot');
    c.blob(fa[0] + 1, fa[1], 2.3, 1.4, 'leather');
    const head = up(neck, 3.6, lean + 12);
    c.blob(head[0], head[1], 3.3, 3.6, 'rot');
    c.line([head[0] + 0.5, head[1] + 2], [head[0] + 3, head[1] + 2.4], DARK);
    c.dot(head[0] + 1.8, head[1] - 0.4, GLOW);
    if (helmet) c.blob(head[0] - 0.3, head[1] - 1.6, 3.9, 2.3, 'metal');
    // Arma
    const s = up(hip, 11, lean);
    const y = s[1] + 1.5;
    if (gun === 'shotgun') {
      c.limb([s[0] - 3, y + 1], [s[0] + 3, y], 1.6, 'wood');
      c.limb([s[0] + 2, y], [s[0] + 17, y], 1.2, 'metal');
      c.limb([s[0] + 6, y + 1.6], [s[0] + 13, y + 1.6], 0.9, 'wood');
    } else if (gun === 'mg') {
      c.limb([s[0] - 2, y + 1], [s[0] + 4, y], 1.7, 'metal');
      c.limb([s[0] + 3, y], [s[0] + 20, y], 1.1, 'metal');
      c.blob(s[0] + 7, y + 3, 2.6, 2.6, 'metal');
      c.limb([s[0] + 12, y - 0.6], [s[0] + 18, y - 0.6], 0.6, 'copper');
    } else {
      c.limb([s[0] - 4, y], [s[0] + 15, y], 2.6, 'metal');
      c.limb([s[0] + 3, y], [s[0] + 4, y], 2.8, 'copper');
      c.blob(s[0] + 16, y, 1.6, 2.6, 'maw');
    }
    if (fire) {
      const tip = s[0] + (gun === 'mg' ? 21 : gun === 'shotgun' ? 18 : 17);
      for (const [dx, dy] of [[0, 0], [1, -1], [1, 1], [2, 0]]) c.dot(tip + dx, y + dy, GLOW);
    }
    // Braços: o de trás na telha, o da frente no cabo
    const elbowB = [s[0] + 4, s[1] + 6];
    c.limb(s, elbowB, 1.3, 'rot');
    c.limb(elbowB, [s[0] + 9, y + 1], 1.1, 'rot');
    c.limb(s, [s[0] - 1, s[1] + 5], 1.4, cloth);
    c.limb([s[0] - 1, s[1] + 5], [s[0] + 1, y + 1], 1.2, 'rot');
  });
}
const gunner = (i) => undead(i, { gun: 'shotgun', cloth: 'leather' });
const sentry = (i) => undead(i, { gun: 'mg', cloth: 'tunic', helmet: true });
const herald = (i) => undead(i, { gun: 'launcher', cloth: 'robe', helmet: true });

// ---------- Cavaleiro Caído (48×48): 0-1 andando, 2 erguendo a espada, 3 golpe ----------
function fallen(i) {
  return frame(48, 48, (c) => {
    const hip = [20, 29];
    const lean = i === 3 ? 14 : 4;
    const neck = up(hip, 13, lean);
    const legs = i === 0 ? [{ t: -16, k: 12 }, { t: 16, k: 24 }] : i === 1 ? [{ t: 14, k: 26 }, { t: -14, k: 8 }] : [{ t: -10, k: 8 }, { t: 18, k: 16 }];
    const leg = ({ t, k }) => {
      const knee = down(hip, 9, t);
      return [knee, down(knee, 9, t - k)];
    };
    const [bk, ba] = leg(legs[0]);
    c.limb(hip, bk, 2.3, 'metal');
    c.limb(bk, ba, 2, 'metal');
    c.tube(hip, neck, [4.4, 4, 5], 'metal');
    c.line(up(hip, 6, lean - 70), up(hip, 6, lean + 70), 0x2a2420);
    c.tube(up(hip, 1, lean), up(hip, -7, lean), [4.6, 5.4], 'tunic'); // saiote rasgado
    const [fk, fa] = leg(legs[1]);
    c.limb(hip, fk, 2.4, 'metal');
    c.limb(fk, fa, 2.1, 'metal');
    const head = up(neck, 4, lean);
    c.blob(head[0], head[1], 3.8, 4.2, 'metal');
    c.line([head[0] - 0.5, head[1]], [head[0] + 3.5, head[1]], DARK);
    c.dot(head[0] + 2.5, head[1], GLOW);
    // Espada (atrás do escudo quando parado)
    const s = up(hip, 11, lean);
    const blade = i === 2 ? [[s[0] - 2, s[1] - 2], [s[0] - 6, s[1] - 18]] : i === 3 ? [[s[0] + 6, s[1] + 4], [s[0] + 22, s[1] + 10]] : [[s[0] + 2, s[1] + 8], [s[0] + 8, s[1] + 20]];
    c.limb(s, blade[0], 1.6, 'metal');
    c.limb(blade[0], blade[1], 0.9, 'steel');
    c.line(blade[0], blade[1], 0xd8dce4);
    // Escudo de frente (some no golpe, quando vai para o lado)
    if (i !== 3) {
      c.blob(s[0] + 9, s[1] + 7, 4.2, 8.5, 'shield');
      c.line([s[0] + 9, s[1]], [s[0] + 9, s[1] + 14], 0x6a1a18);
      c.line([s[0] + 6, s[1] + 5], [s[0] + 12, s[1] + 5], 0x6a1a18);
    }
  });
}

// ---------- Espectro (48×48): 0-1 flutuando, 2 lançando ----------
function wraith(i) {
  return frame(48, 48, (c) => {
    const bob = i === 1 ? 1 : 0;
    const cast = i === 2;
    c.tube([22, 44 + bob], [24, 14 + bob], [2.5, 7, 7.5, 5], 'robe');
    for (let k = 0; k < 5; k++) c.limb([16 + k * 3, 38 + bob], [15 + k * 3 + (k % 2), 46 + bob - (k % 2) * 2], 1.1, 'robe');
    c.blob(25, 12 + bob, 5.5, 6, 'robe'); // capuz
    c.blob(27, 13 + bob, 3, 3.6, 'bone');
    c.dot(28, 12 + bob, cast ? 0xffffff : 0x9a6aff);
    c.dot(26, 12 + bob, cast ? 0xffffff : 0x9a6aff);
    c.line([26, 15 + bob], [29, 15 + bob], DARK);
    const hand = cast ? [40, 18 + bob] : [34, 28 + bob];
    c.limb([27, 20 + bob], [32, cast ? 20 + bob : 26 + bob], 1.4, 'robe');
    c.limb([32, cast ? 20 + bob : 26 + bob], hand, 1.1, 'bone');
    if (cast) {
      c.blob(43, 18 + bob, 3, 3, 'arcane');
      for (const [dx, dy] of [[4, -3], [3, 4], [-1, -4]]) c.dot(43 + dx, 18 + bob + dy, 0xd8b8ff);
    }
  });
}

const frames = (fn, n) => Array.from({ length: n }, (_, i) => fn(i));

/** Folhas: chave → { size: [w, h], frames (grades de cores) } */
export const MONSTER_SHEETS = {
  larva: { size: [48, 48], frames: frames(larva, 3) },
  ghoul: { size: [48, 48], frames: frames(ghoul, 4) },
  spitter: { size: [48, 48], frames: frames(spitter, 3) },
  carcass: { size: [48, 48], frames: frames(carcass, 4) },
  brute: { size: [64, 64], frames: frames(brute, 5) },
  abomination: { size: [128, 112], frames: frames(abomination, 5) },
  gunner: { size: [48, 48], frames: frames(gunner, 4) },
  sentry: { size: [48, 48], frames: frames(sentry, 4) },
  herald: { size: [48, 48], frames: frames(herald, 4) },
  fallen: { size: [48, 48], frames: frames(fallen, 4) },
  wraith: { size: [48, 48], frames: frames(wraith, 3) },
};
