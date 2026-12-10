// Personagens jogáveis (48×48, olhando para a direita) no estilo volumétrico "realista sujo" (volume.mjs).
// O corpo é desenhado SEM os braços: no jogo, os dois braços são montados em segmentos (braço e
// antebraço) por cinemática inversa, com a mão de perto no cabo da arma e a de longe na telha.
// Só o quadro de morte tem os braços no desenho.
// Modelos: fulanov (Cavaleiro: armadura de placas, penacho), cacador (Caçador: capuz, manto, couro),
// templario (Templário: sobreveste branca com cruz, capa curta, elmo balde), bastiao (Bastião: armadura
// pesada inteira na cor da ordem, ombreira com brasão, mochila com escapes; cada cor é uma ordem).
// Chaves: <modelo><sufixo da cor>; braços: <chave>-arm-upper / <chave>-arm-fore.
// Ombro em pé a 32 px dos pés (PLAYER.muzzleHeight); agachado a 18 (crouchMuzzleHeight).
import { canvas, down, ramp, up } from './volume.mjs';

export const FRAME = 48;
const P = { torso: 13.5, thigh: 10, shin: 10, headR: 3.2, upperArm: 7.5, foreArm: 7.5, limb: 1.9 };

function skeleton(pose) {
  const { hip, lean } = pose;
  const neck = up(hip, P.torso, lean);
  const shoulder = up(hip, P.torso - 2.5, lean);
  const head = up(neck, P.headR + 1.2, lean + (pose.headTilt ?? 0));
  const leg = ({ t, k }) => {
    const knee = down(hip, P.thigh, t);
    return { knee, ankle: down(knee, P.shin, t - k) };
  };
  const u = pose.arm?.u ?? 8;
  const elbow = down(shoulder, P.upperArm, u);
  const hand = down(elbow, P.foreArm, u + (pose.arm?.f ?? 20));
  return { hip, neck, head, shoulder, back: leg(pose.back), front: leg(pose.front), elbow, hand, lean };
}

// ---------- Cavaleiro ----------
function knight(c, s, pose) {
  const L = P.limb;
  const sway = pose.cape ?? 0;
  if (pose.arms) {
    c.limb(s.shoulder, s.elbow, L * 1.15, 'dark');
    c.limb(s.elbow, s.hand, L, 'dark');
  }
  c.limb(s.hip, s.back.knee, L * 1.3, 'dark');
  c.limb(s.back.knee, s.back.ankle, L * 1.15, 'dark');
  c.limb(s.back.ankle, [s.back.ankle[0] + 3.5, s.back.ankle[1]], 1.4, 'dark');
  c.tube(s.hip, s.neck, [3.9, 3.5, 4.6, 5], 'steel');
  c.tube(s.hip, down(s.hip, 5, -sway), [4, 4.6], 'steel');
  const chest = up(s.hip, 12, s.lean);
  c.limb([chest[0] - 3, chest[1] - 1], [s.hip[0] + 3, s.hip[1] - 4], 0.8, 'team');
  c.limb(s.hip, s.front.knee, L * 1.35, 'steel');
  c.blob(s.front.knee[0] + 0.6, s.front.knee[1], 2, 1.8, 'steel');
  c.limb(s.front.knee, s.front.ankle, L * 1.2, 'steel');
  c.limb(s.front.ankle, [s.front.ankle[0] + 4, s.front.ankle[1]], 1.5, 'steel');
  c.blob(s.shoulder[0] - 0.5, s.shoulder[1] - 0.5, 4, 3, 'steel');
  c.blob(s.shoulder[0] - 0.3, s.shoulder[1] + 1.6, 3.3, 1.8, 'steel');
  c.limb(s.neck, up(s.neck, 1.5, s.lean), 2, 'dark');
  const top = [s.head[0] - 0.5, s.head[1] - P.headR - 1.2];
  c.limb(top, [top[0] - 4 - sway * 0.4, top[1] - 2], 1.4, 'team');
  c.limb([top[0] - 4 - sway * 0.4, top[1] - 2], [top[0] - 8 - sway, top[1] + 2], 1.1, 'team');
  c.blob(s.head[0], s.head[1], P.headR + 0.8, P.headR + 1.1, 'steel');
  c.line([s.head[0] + 0.3, s.head[1] - 0.2], [s.head[0] + 3.8, s.head[1] - 0.2], pose.visor ?? 0x1a1410);
  c.line([s.head[0] + 1, s.head[1] + 1.4], [s.head[0] + 3.6, s.head[1] + 1.4], 0x3a3f48);
}

// ---------- Caçador ----------
function hunter(c, s, pose) {
  const L = P.limb;
  const sway = pose.cape ?? 0;
  const nape = up(s.neck, -1, s.lean);
  for (let i = 0; i < 4; i++) c.limb(nape, [s.hip[0] - 2 - i * 1.4 - sway, s.hip[1] + 11 - sway * 0.4], 1.6, 'team');
  if (pose.arms) {
    c.limb(s.shoulder, s.elbow, L, 'leather');
    c.limb(s.elbow, s.hand, L * 0.9, 'leather');
  }
  c.limb(s.hip, s.back.knee, L * 1.1, 'cloth');
  c.limb(s.back.knee, s.back.ankle, L * 1.05, 'leather');
  c.limb(s.back.ankle, [s.back.ankle[0] + 3, s.back.ankle[1]], 1.2, 'leather');
  c.tube(s.hip, s.neck, [3.1, 2.7, 3.6, 3.9], 'leather');
  c.line(up(s.hip, 3, s.lean - 20), up(s.hip, 12, s.lean + 18), 0x2a1c14);
  c.limb(s.hip, s.front.knee, L * 1.15, 'cloth');
  c.limb(s.front.knee, s.front.ankle, L * 1.1, 'leather');
  c.limb(s.front.ankle, [s.front.ankle[0] + 3.5, s.front.ankle[1]], 1.3, 'leather');
  c.blob(s.head[0] - 0.4, s.head[1] - 0.2, P.headR + 0.9, P.headR + 1.3, 'team');
  c.blob(s.head[0] + 1.3, s.head[1] + 0.6, 1.7, 2, 'cloth');
  c.dot(s.head[0] + 1.6, s.head[1] + 0.3, pose.visor === 0x161214 ? 0x161214 : 0xe8b070);
}

// ---------- Templário ----------
function templar(c, s, pose) {
  const L = P.limb;
  const sway = pose.cape ?? 0;
  const nape = up(s.neck, -1, s.lean);
  for (let i = 0; i < 3; i++) c.limb(nape, [s.hip[0] - 3 - i * 1.3 - sway * 0.8, s.hip[1] + 5 - sway * 0.3], 1.7, 'team');
  if (pose.arms) {
    c.limb(s.shoulder, s.elbow, L * 0.95, 'mail');
    c.limb(s.elbow, s.hand, L * 0.9, 'mail');
  }
  c.limb(s.back.knee, s.back.ankle, L * 0.95, 'mail');
  c.limb(s.back.ankle, [s.back.ankle[0] + 3, s.back.ankle[1]], 1.2, 'leather');
  c.limb(s.hip, s.front.knee, L, 'mail');
  const hem = down(s.hip, 10, -sway * 1.5);
  c.tube(hem, s.neck, [4.6, 3.8, 3.1, 3.6, 3.7], 'linen');
  c.limb(up(s.hip, 1, s.lean), up(s.hip, 11, s.lean), 0.9, 'team');
  const arm = up(s.hip, 8, s.lean);
  c.limb([arm[0] - 2.6, arm[1]], [arm[0] + 2.6, arm[1]], 0.9, 'team');
  c.limb(up(s.hip, 4, s.lean - 90), up(s.hip, 4, s.lean + 90), 0.7, 'leather');
  c.limb(s.front.knee, s.front.ankle, L * 0.95, 'mail');
  c.limb(s.front.ankle, [s.front.ankle[0] + 3.5, s.front.ankle[1]], 1.3, 'leather');
  c.blob(s.neck[0], s.neck[1] - 0.5, 3, 2.2, 'mail');
  const hx = s.head[0];
  const hy = s.head[1];
  c.tube([hx, hy + P.headR * 0.9], [hx, hy - P.headR - 0.4], [P.headR + 0.3, P.headR + 0.5, P.headR + 0.5], 'steel');
  c.line([hx - P.headR, hy - P.headR - 0.3], [hx + P.headR, hy - P.headR - 0.3], 0x8a909a);
  c.line([hx + 0.3, hy - 0.5], [hx + 3.6, hy - 0.5], pose.visor ?? 0x161214);
  c.line([hx + 1.8, hy - 0.5], [hx + 1.8, hy + 2.4], 0x161214);
}

// ---------- Bastião (armadura pesada inteira na cor da ordem) ----------
const BONE = 0xeadfc4;
/** Brasão da ordem (3×3 px) centrado em (x, y) */
function emblem(c, x, y, kind) {
  const d = (dx, dy, col = BONE) => c.dot(x + dx, y + dy, col);
  if (kind === 'anchor') { d(0, -1); d(0, 0); d(-1, 1); d(0, 1); d(1, 1); }
  if (kind === 'hammer') { d(-1, -1); d(0, -1); d(1, -1); d(0, 0); d(0, 1, 0xff8a2e); }
  if (kind === 'drop') { d(0, -1); d(-1, 0); d(0, 0); d(1, 0); d(-1, 1); d(0, 1); d(1, 1); }
  if (kind === 'sun') { d(0, -1, 0xffcd75); d(-1, 0, 0xffcd75); d(1, 0, 0xffcd75); d(0, 1, 0xffcd75); d(0, 0, 0x161214); }
}

function bastion(c, s, pose, team) {
  const L = P.limb;
  const [hx, hy] = s.head;
  // Mochila blindada (atrás) com dois escapes
  const bk = up(s.hip, 9, s.lean);
  c.blob(bk[0] - 5.6, bk[1] - 0.5, 3.1, 5.2, 'steel');
  c.limb([bk[0] - 7, bk[1] - 5], [bk[0] - 7.2, bk[1] - 8.5], 0.9, 'dark');
  c.limb([bk[0] - 4.8, bk[1] - 5.5], [bk[0] - 5, bk[1] - 8], 0.8, 'dark');
  if (pose.arms) {
    c.limb(s.shoulder, s.elbow, L * 1.55, 'team');
    c.limb(s.elbow, s.hand, L * 1.4, 'team');
    c.blob(s.hand[0], s.hand[1], 1.9, 1.7, 'dark');
  }
  c.limb(s.hip, s.back.knee, L * 1.75, 'teamDark');
  c.limb(s.back.knee, s.back.ankle, L * 1.55, 'teamDark');
  c.limb(s.back.ankle, [s.back.ankle[0] + 4.5, s.back.ankle[1]], 1.9, 'dark');
  c.tube(down(s.hip, 1, 0), s.neck, [5.2, 4.7, 5.7, 6.2], 'team');
  c.limb([s.hip[0] - 4.6, s.hip[1] - 0.5], [s.hip[0] + 4.6, s.hip[1] - 0.5], 1.1, 'steel');
  const chest = up(s.hip, 10, s.lean);
  c.limb([chest[0] - 2, chest[1] + 0.5], [chest[0] + 4.5, chest[1] + 1], 0.6, 'steel');
  c.limb(s.hip, s.front.knee, L * 1.85, 'team');
  c.blob(s.front.knee[0] + 0.8, s.front.knee[1], 2.5, 2.2, 'steel');
  c.limb(s.front.knee, s.front.ankle, L * 1.6, 'team');
  c.limb(s.front.ankle, [s.front.ankle[0] + 5, s.front.ankle[1]], 2, 'dark');
  // Gola e elmo redondo com visor de fenda e queixeira
  c.blob(s.neck[0], s.neck[1] + 0.5, 3.4, 2.2, 'dark');
  c.blob(hx, hy + 0.6, P.headR + 1.3, P.headR + 1.2, 'team');
  c.blob(hx + 2.4, hy + 2.4, 1.7, 1.3, 'steel');
  c.line([hx + 0.6, hy - 0.1], [hx + 4.3, hy - 0.1], pose.visor ?? 0xffb040);
  // Ombreira grande com borda de aço e o brasão da ordem
  const sx = s.shoulder[0] - 0.4;
  const sy = s.shoulder[1] + 0.6;
  c.blob(sx, sy, 5.4, 4.3, 'team');
  c.limb([sx - 4.6, sy + 3], [sx + 4.6, sy + 3], 0.7, 'steel');
  emblem(c, Math.round(sx), Math.round(sy - 0.5), team.emblem);
}

// ---------- poses (ordem: 0-1 parado · 2-9 corrida · 10 impulso · 11 subida · 12 ápice · 13-14 queda · 15 pouso · 16 agachado · 17 dano · 18 morto) ----------
const STAND = { hip: [24, 26], lean: 2, back: { t: -5, k: 2 }, front: { t: 4, k: 3 } };
const run = (i) => {
  const a = (i / 8) * Math.PI * 2;
  const leg = (ph) => ({ t: 32 * Math.sin(ph), k: 6 + 62 * Math.max(0, Math.cos(ph)) });
  return { hip: [24, 26 + Math.round(Math.abs(Math.sin(a)) * 1.2)], lean: 9, back: leg(a + Math.PI), front: leg(a), cape: 5 + 2 * Math.sin(a * 2) };
};
const POSES = [
  STAND,
  { ...STAND, hip: [24, 27] },
  ...Array.from({ length: 8 }, (_, i) => run(i)),
  { hip: [24, 29], lean: 16, back: { t: 14, k: 50 }, front: { t: 30, k: 60 }, cape: 2 },
  { hip: [24, 25], lean: 4, back: { t: -18, k: 30 }, front: { t: 40, k: 80 }, cape: 7 },
  { hip: [24, 24], lean: 6, back: { t: 25, k: 90 }, front: { t: 55, k: 100 }, cape: 4 },
  { hip: [24, 25], lean: 0, back: { t: -12, k: 12 }, front: { t: 18, k: 22 }, cape: -4 },
  { hip: [24, 25], lean: -2, back: { t: -16, k: 8 }, front: { t: 12, k: 30 }, cape: -6 },
  { hip: [24, 32], lean: 22, back: { t: 30, k: 85 }, front: { t: 60, k: 105 }, cape: 0 },
  { hip: [24, 40], lean: 18, back: { t: 20, k: 160 }, front: { t: 85, k: 110 }, cape: 0 },
  { ...STAND, lean: -16, headTilt: -10, visor: 0xfff1a8, cape: -4 },
  { hip: [19, 44], lean: 86, headTilt: 10, back: { t: -86, k: 6 }, front: { t: -82, k: 20 }, arm: { u: 25, f: 15 }, arms: true, visor: 0x161214, cape: -8 },
];

const MODELS = { fulanov: knight, cacador: hunter, templario: templar, bastiao: bastion };

/** Cores do time (base de manto, penacho, cruz) */
const TEAMS = { '': 0x41557a, '-r': 0x7a3434, '-g': 0x3d5e44, '-y': 0x8f7838 };
/** Bastião: cada cor é uma ordem (armadura na cor viva da ordem + brasão); nomes em src/art/sprites.ts (MODELS) */
const ORDERS = {
  '': { color: 0x2e4f94, emblem: 'anchor' },
  '-r': { color: 0x8e2626, emblem: 'drop' },
  '-g': { color: 0x2f6a34, emblem: 'hammer' },
  '-y': { color: 0xb8902a, emblem: 'sun' },
};
const mats = (team) => ({
  steel: ramp(0x7c838e, { spread: 1.1 }),
  dark: ramp(0x4a4f58),
  team: ramp(team, { sat: 0.8 }),
  leather: ramp(0x5e4432, { sat: 0.7 }),
  cloth: ramp(0x3f3a46, { sat: 0.6 }),
  mail: ramp(0x666b73, { spread: 1.3 }),
  linen: ramp(0xc4bba4, { sat: 0.45, spread: 0.9 }),
});
/** Paleta do Bastião: a cor da ordem e um tom mais escuro dela (perna de trás) */
const orderMats = (color) => {
  const team = ramp(color, { sat: 0.85 });
  return { ...mats(color), team, teamDark: team.map((_, i, a) => a[Math.max(0, i - 1)]) };
};

// ---------- braços (segmentos para a cinemática inversa no jogo) ----------
/** Segmento desenhado na horizontal: começa em (ARM_SEG.ox, ARM_SEG.oy) e tem ARM_SEG.len de comprimento */
export const ARM_SEG = { w: 14, h: 7, ox: 3, oy: 3, len: 7.5 };
const ARM_MATS = {
  fulanov: { upper: ['steel', 2.2], fore: ['steel', 1.9], hand: 'dark' },
  cacador: { upper: ['leather', 1.9], fore: ['leather', 1.7], hand: 'leather' },
  templario: { upper: ['mail', 1.9], fore: ['mail', 1.8], hand: 'leather' },
  bastiao: { upper: ['team', 2.6], fore: ['team', 2.4], hand: 'dark' },
};
function armPart(model, part, palette) {
  const { ox, oy, len, w, h } = ARM_SEG;
  const c = canvas(w, h);
  const [mat, r] = ARM_MATS[model][part];
  c.limb([ox, oy], [ox + len, oy], r, mat);
  if (part === 'fore') c.blob(ox + len + 0.3, oy, 1.5, 1.4, ARM_MATS[model].hand); // mão / manopla
  return c.finish(palette);
}

/** Folhas do corpo: chave → quadros (grades de cores) */
export const FIGHTER_SHEETS = {};
/** Segmentos de braço: chave → grade de cores */
export const ARM_PARTS = {};
for (const [model, draw] of Object.entries(MODELS)) {
  for (const [suffix, team] of Object.entries(TEAMS)) {
    const order = ORDERS[suffix];
    const palette = model === 'bastiao' ? orderMats(order.color) : mats(team);
    const key = `${model}${suffix}`;
    FIGHTER_SHEETS[key] = POSES.map((pose) => {
      const c = canvas(FRAME, FRAME);
      draw(c, skeleton(pose), pose, order);
      return c.finish(palette);
    });
    ARM_PARTS[`${key}-arm-upper`] = armPart(model, 'upper', palette);
    ARM_PARTS[`${key}-arm-fore`] = armPart(model, 'fore', palette);
  }
}

// Armaduras do Ato 1 (fuzileiro moderno, soldado-a1..a3): scripts/art/soldier.mjs

// ---------- Ato 2: roupa abissal (V3 "Cavaleiro abissal", escolha do usuário) ----------
// Carapaça em gomos, elmo com barbatana e capa de algas. b0 = início do Ato 2; b1-b3 = patentes I-III.
const ABYSS_GLOW = 0x7ff0e0;
function abyssal(c, s, pose, tier) {
  const sway = pose.cape ?? 0;
  const nape = up(s.neck, -1, s.lean);
  const strips = tier >= 3 ? 6 : 3;
  const len = tier >= 3 ? 15 : tier >= 1 ? 10 : 6;
  for (let i = 0; i < strips; i++) c.limb(nape, [s.hip[0] - 2 - i * 1.3 - sway, s.hip[1] + len - sway * 0.4], 1.5, 'kelp');
  if (pose.arms) {
    c.limb(s.shoulder, s.elbow, P.limb * 1.15, 'shellDark');
    c.limb(s.elbow, s.hand, P.limb, 'shellDark');
  }
  const L = P.limb * 1.15;
  c.limb(s.hip, s.back.knee, L * 1.2, 'shellDark');
  c.limb(s.back.knee, s.back.ankle, L * 1.1, 'shellDark');
  c.limb(s.back.ankle, [s.back.ankle[0] + 3.5, s.back.ankle[1]], 1.6, 'shellDark');
  c.tube(s.hip, s.neck, [3.9, 3.5, 4.6, 5], 'shell');
  c.tube(s.hip, down(s.hip, 5, -sway), [4, 4.6], 'shell');
  for (const k of [4, 7, 10]) {
    const p = up(s.hip, k, s.lean);
    c.line([p[0] - 3.5, p[1]], [p[0] + 3.8, p[1]], 0x1a2a2c);
  }
  if (tier >= 2) c.limb([s.hip[0] - 3.6, s.hip[1] - 1], [s.hip[0] + 4.2, s.hip[1] - 1], 0.8, 'pearl');
  c.limb(s.hip, s.front.knee, L * 1.25, 'shell');
  c.limb(s.front.knee, s.front.ankle, L * 1.15, 'shell');
  c.limb(s.front.ankle, [s.front.ankle[0] + 4, s.front.ankle[1]], 1.7, 'shellDark');
  c.blob(s.shoulder[0] - 0.5, s.shoulder[1] - 0.5, 4, 3, tier >= 2 ? 'pearl' : 'shell');
  c.blob(s.shoulder[0] - 0.3, s.shoulder[1] + 1.6, 3.3, 1.8, 'shell');
  if (tier >= 3) {
    c.line([s.shoulder[0] - 4, s.shoulder[1] + 2.5], [s.shoulder[0] + 3, s.shoulder[1] + 2.5], ABYSS_GLOW);
    c.line(up(s.hip, 1, s.lean), [s.hip[0] + 4, s.hip[1] - 1], ABYSS_GLOW);
  }
  // elmo com barbatana dorsal
  const top = [s.head[0] - 0.5, s.head[1] - P.headR - 1];
  const fin = tier >= 1 ? 'pearl' : 'shellDark';
  c.limb(top, [top[0] - 3 - sway * 0.3, top[1] - 3], 1.3, fin);
  c.limb([top[0] - 3 - sway * 0.3, top[1] - 3], [top[0] - 7 - sway * 0.6, top[1] - 1], 1, fin);
  if (tier >= 3) c.limb([top[0] - 2, top[1] - 1], [top[0] - 6, top[1] + 2], 0.9, fin);
  c.blob(s.head[0], s.head[1], P.headR + 0.8, P.headR + 1.1, 'shell');
  const visor = pose.visor ?? (tier >= 1 ? ABYSS_GLOW : 0x2a4a48);
  c.line([s.head[0] + 0.3, s.head[1] - 0.2], [s.head[0] + 3.8, s.head[1] - 0.2], visor);
  c.line([s.head[0] + 1, s.head[1] + 1.4], [s.head[0] + 3.6, s.head[1] + 1.4], 0x1a2a2c);
}
const ABYSS_TIERS = [
  { shell: ramp(0x6a5a4a, { sat: 0.6 }), shellDark: ramp(0x4a3e34, { sat: 0.6 }), kelp: ramp(0x3a4a2e, { sat: 0.6 }) },
  { shell: ramp(0x3e5a58, { sat: 0.7 }), shellDark: ramp(0x2a3e3e, { sat: 0.7 }), kelp: ramp(0x2e5a34, { sat: 0.7 }) },
  { shell: ramp(0x2a4a50, { sat: 0.8 }), shellDark: ramp(0x1c3238, { sat: 0.8 }), kelp: ramp(0x2a6a3e, { sat: 0.8 }) },
  { shell: ramp(0x22262e, { spread: 1.1 }), shellDark: ramp(0x161a20, { spread: 1.1 }), kelp: ramp(0x1e6a4e, { sat: 0.9 }) },
];
ARM_MATS.abissal = { upper: ['shell', 2.3], fore: ['shell', 2], hand: 'shellDark' };
ABYSS_TIERS.forEach((tierMats, tier) => {
  const key = `fulanov-b${tier}`;
  const palette = { ...mats(TEAMS['']), pearl: ramp(0xdcd6e4, { sat: 0.5, spread: 0.8 }), ...tierMats };
  FIGHTER_SHEETS[key] = POSES.map((pose) => {
    const c = canvas(FRAME, FRAME);
    abyssal(c, skeleton(pose), pose, tier);
    return c.finish(palette);
  });
  ARM_PARTS[`${key}-arm-upper`] = armPart('abissal', 'upper', palette);
  ARM_PARTS[`${key}-arm-fore`] = armPart('abissal', 'fore', palette);
});

/** Peças internas, para páginas de comparação de visuais */
export { knight, mats, POSES, skeleton };
