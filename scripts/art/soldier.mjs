// Fulanov do Ato 1: fuzileiro moderno (versão C "Operações noturnas", armaduras P0 "padrão das armas",
// escolhas do usuário). Patentes seguem a lógica dos upgrades das armas:
//   soldado    = uniforme, colete de alças, capacete com visão noturna levantada
//   soldado-a1 = Mk I: equipamento padrão preto (colete de placas, ombreira, rádio)
//   soldado-a2 = Mk II: acessórios (visão noturna abaixada, lanterna e luz no capacete, ombreiras, coxas e canelas)
//   soldado-a3 = Mk III: cerâmica azul-aço com filetes ciano, elmo fechado com visor ciano e mochila de energia
// Corpo sem braços (os braços são montados no jogo, como nos outros modelos); 19 quadros na ordem de fighters.mjs.
import { canvas, down, ramp, up } from './volume.mjs';
import { ARM_SEG, FRAME, POSES, skeleton } from './fighters.mjs';

const CYAN = 0x5ae8ff;
const NVG = 0x6aff9a;

const pal = (o) => ({
  uni: ramp(0x3e434a, { spread: 1.1 }), uniDark: ramp(0x2e3238, { spread: 1.1 }), gear: ramp(0x1c1e22, { spread: 0.8 }),
  helm: ramp(0x4a5058, { spread: 1.1 }), skin: ramp(0x2a2c30), boot: ramp(0x1e2024), glove: ramp(0x222428), dark: ramp(0x1e2024),
  plate: ramp(0x4a5058, { spread: 1.1 }), plateDark: ramp(0x363a42, { spread: 1.1 }), frame: ramp(0x6a7480, { spread: 1.1 }),
  ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ramp(v, { sat: 0.9 })])),
});

/**
 * o = { bulk, vest: 'rig'|'carrier'|'heavy'|'shell', pauldron: 0..3, thigh, shin, collar, groin,
 *       helmet: 'nvgUp'|'nvgDown'|'closed', pack: null|'radio'|'reactor', acc, glow }
 */
function trooper(c, s, pose, o) {
  const B = o.bulk ?? 1;
  const L = 1.9 * B;
  const [hx, hy] = s.head;
  const bk = up(s.hip, 8.5, s.lean);
  const off = pose.visor === 0x161214; // quadro de morte: luzes apagadas
  const lit = (x, y) => c.dot(x, y, off ? 0x2a3a40 : CYAN);
  if (o.pack === 'radio') { c.blob(bk[0] - 4.8, bk[1], 2.8, 4.6, 'gear'); c.line([bk[0] - 6, bk[1] - 4], [bk[0] - 8.5, bk[1] - 13], 0x1a1a1a); }
  if (o.pack === 'reactor') {
    c.blob(bk[0] - 5.4 * B, bk[1], 3.2 * B, 5.2, 'plateDark');
    c.limb([bk[0] - 7.6 * B, bk[1] - 4], [bk[0] - 7.6 * B, bk[1] + 3], 0.7, 'frame');
    for (const dy of [-3, -1, 1, 3]) lit(bk[0] - 8.6 * B, bk[1] + dy);
  }
  if (pose.arms) {
    c.limb(s.shoulder, s.elbow, L * 1.1, o.pauldron >= 2 ? 'plate' : 'uni');
    c.limb(s.elbow, s.hand, L, 'uni');
    c.blob(s.hand[0], s.hand[1], 1.4 * B, 1.3 * B, 'glove');
  }
  // perna de trás
  c.limb(s.hip, s.back.knee, L * 1.4, 'uniDark');
  c.limb(s.back.knee, s.back.ankle, L * 1.25, 'uniDark');
  if (o.thigh) c.limb(down(s.hip, 1.5, pose.back.t), down(s.hip, 7.5, pose.back.t), L * 1.5, 'plateDark');
  if (o.shin) c.limb(down(s.back.knee, 1, pose.back.t - pose.back.k), down(s.back.knee, 7, pose.back.t - pose.back.k), L * 1.35, 'plateDark');
  c.limb([s.back.ankle[0] - 0.4, s.back.ankle[1] - 1.5], s.back.ankle, 1.6 * B, 'boot');
  c.limb(s.back.ankle, [s.back.ankle[0] + 3.6 * B, s.back.ankle[1] + 0.2], 1.5 * B, 'boot');
  // tronco e cinto
  c.tube(s.hip, s.neck, [3.9 * B, 3.5 * B, 4.4 * B, 4.8 * B], 'uni');
  c.limb([s.hip[0] - 4.2 * B, s.hip[1] - 0.6], [s.hip[0] + 4.4 * B, s.hip[1] - 0.6], 0.9, 'dark');
  const ch = up(s.hip, 9, s.lean);
  if (o.vest === 'rig') {
    c.limb([ch[0] + 3, ch[1] - 3], [s.hip[0] + 3.8, s.hip[1] - 1.5], 0.8, 'gear');
    c.limb([ch[0] - 2.6, ch[1] - 3], [s.hip[0] - 3, s.hip[1] - 1.5], 0.8, 'gear');
  }
  if (o.vest === 'carrier' || o.vest === 'heavy') {
    const big = o.vest === 'heavy' ? 1.18 : 1;
    c.tube(up(s.hip, 2.5, s.lean), up(s.hip, 12.5, s.lean), [4.6 * big * B, 4.9 * big * B, 5.2 * big * B], 'gear');
    const m = up(s.hip, 5, s.lean);
    for (const dx of [1.6, 3.8]) c.blob(m[0] + dx * B, m[1], 1.1, 1.7, 'uniDark');
    if (o.vest === 'heavy') { const p = up(s.hip, 10, s.lean); c.blob(p[0] + 2.4 * B, p[1], 3 * B, 2.6, 'plate'); }
  }
  if (o.vest === 'shell') {
    c.tube(up(s.hip, 1.5, s.lean), up(s.hip, 13, s.lean), [5 * B, 5.4 * B, 5.8 * B], 'plate');
    const p = up(s.hip, 9.5, s.lean);
    c.blob(p[0] + 2.2 * B, p[1], 3.4 * B, 3, 'plate');
    if (o.glow) { c.line(up(s.hip, 3, s.lean), up(s.hip, 12, s.lean), off ? 0x2a3a40 : CYAN); lit(p[0] + 3, p[1]); }
  }
  if (o.groin) c.tube(s.hip, down(s.hip, 4.5, 0), [3.6 * B, 2.6 * B], 'plate');
  // perna da frente
  c.limb(s.hip, s.front.knee, L * 1.45, 'uni');
  c.limb(s.front.knee, s.front.ankle, L * 1.3, 'uni');
  if (o.thigh) c.limb(down(s.hip, 1.5, pose.front.t), down(s.hip, 7.5, pose.front.t), L * 1.6, 'plate');
  if (o.shin) c.limb(down(s.front.knee, 1, pose.front.t - pose.front.k), down(s.front.knee, 7.5, pose.front.t - pose.front.k), L * 1.45, 'plate');
  c.blob(s.front.knee[0] + 1, s.front.knee[1], 1.8 * B, 1.7 * B, o.thigh ? 'plateDark' : 'gear');
  c.limb([s.front.ankle[0] - 0.4, s.front.ankle[1] - 1.6], s.front.ankle, 1.7 * B, 'boot');
  c.limb(s.front.ankle, [s.front.ankle[0] + 4 * B, s.front.ankle[1] + 0.2], 1.6 * B, 'boot');
  // ombro
  const pr = [0, 3.4, 4.2, 5.2][o.pauldron ?? 0];
  if (pr) {
    c.blob(s.shoulder[0] - 0.4, s.shoulder[1], pr * B, pr * 0.72 * B, 'plate');
    if (o.pauldron >= 3) c.limb([s.shoulder[0] - 4 * B, s.shoulder[1] + 2.6], [s.shoulder[0] + 3.6 * B, s.shoulder[1] + 2.6], 0.6, 'plateDark');
    if (o.glow) c.line([s.shoulder[0] - 3, s.shoulder[1] + 1.6], [s.shoulder[0] + 2.6, s.shoulder[1] + 1.6], off ? 0x2a3a40 : CYAN);
  } else c.blob(s.shoulder[0] - 0.3, s.shoulder[1] + 0.4, 2.6, 2, 'uni');
  // gola / pescoço
  if (o.collar) c.blob(s.neck[0], s.neck[1] + 0.4, 3.8 * B, 2.4, 'plate');
  else c.limb(s.neck, up(s.neck, 1.5, s.lean), 1.5, 'skin');
  // cabeça (balaclava + capacete)
  if (o.acc) {
    c.limb([hx - 3.6, hy - 1.6], [hx - 1.6, hy - 1.6], 0.7, 'dark');
    c.dot(hx - 4.2, hy - 3.6, off ? 0x161214 : o.glow ? CYAN : 0x6aff5a);
  }
  c.blob(hx + 0.8, hy + 1.2, 2.8, 2.6, 'skin');
  if (o.helmet === 'closed') {
    c.blob(hx, hy - 0.4, 4.1, 3.9, 'helm');
    c.blob(hx + 2.4, hy + 1.6, 1.8, 1.6, 'plateDark');
    c.line([hx + 0.8, hy - 0.4], [hx + 4.4, hy - 0.4], off ? 0x161214 : CYAN);
    if (o.glow) c.dot(hx - 2, hy - 3.6, off ? 0x161214 : CYAN);
    if (o.acc) { c.limb([hx - 3.8, hy - 1], [hx - 1.8, hy - 1], 0.7, 'frame'); c.dot(hx - 1.2, hy - 1, 0xfff6d0); }
    return;
  }
  c.blob(hx - 0.3, hy - 1.2, 3.9, 3, 'helm');
  c.limb([hx - 3.6, hy - 0.2], [hx + 3, hy - 0.4], 0.6, 'helm');
  if (o.helmet === 'nvgDown') {
    c.limb([hx + 1.5, hy + 0.2], [hx + 4.6, hy + 0.2], 0.9, 'dark');
    c.dot(hx + 5, hy + 0.2, off ? 0x161214 : NVG);
    c.dot(hx + 4.4, hy - 0.8, off ? 0x161214 : NVG);
  } else {
    c.limb([hx + 1.6, hy - 3], [hx + 3.8, hy - 2.6], 0.8, 'dark');
    c.dot(hx + 4.2, hy - 2.6, NVG);
    c.dot(hx + 2.6, hy + 0.6, off ? 0x161214 : 0x9aa0a8);
  }
}

/** Patentes: corpo, cores e braços [raio do braço, raio do antebraço, material, material] */
const TIERS = [
  { o: { vest: 'rig', helmet: 'nvgUp' }, pal: {}, arm: [2, 1.8, 'uni', 'uni'] },
  { o: { vest: 'carrier', pauldron: 1, helmet: 'nvgUp', pack: 'radio' }, pal: {}, arm: [2.1, 1.9, 'uni', 'uni'] },
  {
    o: { vest: 'heavy', pauldron: 2, thigh: 1, shin: 1, helmet: 'nvgDown', pack: 'radio', acc: 1, bulk: 1.06 },
    pal: { plate: 0x2a2c30, plateDark: 0x1e2024, helm: 0x2a2c30 }, arm: [2.3, 2.1, 'plate', 'uni'],
  },
  {
    o: { vest: 'shell', pauldron: 3, thigh: 1, shin: 1, collar: 1, groin: 1, helmet: 'closed', pack: 'reactor', glow: true, acc: 1, bulk: 1.12 },
    pal: { plate: 0x2a3a4a, plateDark: 0x1e2a36, helm: 0x2a3a4a, frame: 0x3aa8c8, uni: 0x22262c, uniDark: 0x181b20 }, arm: [2.5, 2.3, 'plate', 'plate'],
  },
];

/** Segmento de braço (mesma geometria de ARM_SEG dos outros modelos) */
function armPart(tier, part, palette) {
  const { ox, oy, len, w, h } = ARM_SEG;
  const c = canvas(w, h);
  const [ru, rf, mu, mf] = tier.arm;
  c.limb([ox, oy], [ox + len, oy], part === 'upper' ? ru : rf, part === 'upper' ? mu : mf);
  if (part === 'fore') c.blob(ox + len + 0.3, oy, 1.5, 1.4, 'glove');
  return c.finish(palette);
}

/** Folhas: soldado, soldado-a1..a3 → quadros */
export const SOLDIER_SHEETS = {};
/** Braços: <folha>-arm-upper / -arm-fore → grade */
export const SOLDIER_ARMS = {};
TIERS.forEach((tier, i) => {
  const key = i ? `soldado-a${i}` : 'soldado';
  const palette = pal(tier.pal);
  SOLDIER_SHEETS[key] = POSES.map((pose) => {
    const c = canvas(FRAME, FRAME);
    trooper(c, skeleton(pose), pose, tier.o);
    return c.finish(palette);
  });
  SOLDIER_ARMS[`${key}-arm-upper`] = armPart(tier, 'upper', palette);
  SOLDIER_ARMS[`${key}-arm-fore`] = armPart(tier, 'fore', palette);
});
