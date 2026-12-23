// Clarões da boca do cano (um desenho por ângulo de mira), estrelas de impacto (iguais em qualquer direção) e rastros de
// golpe (para um lado e para o outro). O ponto de apoio, no meio do quadro, é a boca do cano, o ponto atingido ou o ombro
// de quem golpeia.
import { beam, disc, energy, HEAT, hoop, wobble } from './glow.mjs';

const { cos, sin, abs, max, hypot, atan2, PI } = Math;
/** Língua de fogo saindo da boca, `deg` graus fora da mira, de `from` até `to` px */
const tongue = (u, v, deg, from, to, ra, rb) => {
  const a = (deg * PI) / 180;
  return beam(u, v, [cos(a) * from, sin(a) * from], [cos(a) * to, sin(a) * to], ra, rb);
};

/** Pistola e metralhadora: estrela curta com uma língua comprida */
const bullet = (u, v, f) => {
  const jag = 1 + 0.16 * wobble(u * 0.5, v * 0.6, f * 3);
  const spikes = (deg, len, r) => max(tongue(u, v, deg, 1, len, r, 0.3), tongue(u, v, -deg, 1, len, r, 0.3));
  if (f === 0) return max(tongue(u, v, 0, 0, 13, 4.6, 0.6) * 1.7, spikes(52, 9, 2.6) * 1.15, disc(u, v, 6) * 1.5) * jag;
  if (f === 1) return max(tongue(u, v, 0, 2, 20, 4, 0.4) * 1.3, spikes(34, 12, 2.2) * 0.85, disc(u, v, 4.6) * 0.9) * jag;
  return max(tongue(u, v, 0, 9, 19, 2.6, 0.3) * 0.62, spikes(24, 13, 1.4) * 0.3) * jag;
};
/** Escopetas: leque de línguas largas que se rasgam */
const shell = (u, v, f) => {
  const jag = 1 + 0.3 * wobble(u * 0.28 - f, v * 0.34, f * 2 + 4);
  const fan = [[0, 1], [17, 0.86], [-15, 0.92], [32, 0.6], [-34, 0.64]];
  const [from, to, r, k] = [[0, 17, 6, 1.7], [2, 29, 6.4, 1.25], [12, 33, 5, 0.7], [20, 34, 3.4, 0.36]][f];
  return max(...fan.map(([deg, len]) => tongue(u, v, deg, from, to * len, r, 0.5) * k * (0.7 + 0.3 * len)), f < 2 ? disc(u, v, 9 - f * 3) * 1.4 : 0) * jag;
};
/** Lançadores: bola que estoura na boca e vira um anel de gás */
const launch = (u, v, f) => {
  const jag = 1 + 0.34 * wobble(u * 0.24, v * 0.24, f * 2.4 + 9);
  if (f === 0) return max(disc(u - 4, v, 10) * 1.7, tongue(u, v, 0, 0, 16, 6, 1) * 1.3) * jag;
  if (f === 1) return max(disc(u - 7, v, 13) * 1.15, hoop(u - 6, v, 7, 12, 3.4) * 0.9) * jag;
  const r = 9 + (f - 2) * 3;
  return max(hoop(u - 8 - f, v, r * 0.66, r * 1.25, 3) * (0.62 - (f - 2) * 0.28), disc(u - 9 - f * 2, v, 7) * (0.5 - (f - 2) * 0.25)) * jag;
};
/** Energia: agulha comprida, risco atravessado e um anel que corre para a frente */
const arc = (u, v, f) => {
  const needle = tongue(u, v, 0, -3, [15, 21, 24, 20][f], [3.6, 3, 2, 1][f], 0.3) * [1.7, 1.2, 0.7, 0.34][f];
  const cross = beam(u, v, [1.5, -[11, 8, 4, 0.1][f]], [1.5, [11, 8, 4, 0.1][f]], [1.8, 1.5, 1.1, 0.2][f]) * [1.3, 0.8, 0.45, 0][f];
  const ring = hoop(u - 3 - f * 4, v, 1.6 + f * 0.8, 5 + f * 2.6, 1.3) * [0.9, 0.95, 0.6, 0.32][f];
  return max(needle, cross, ring, disc(u, v, [6.4, 4.4, 2, 0.1][f]) * 1.5);
};
/** Magias: coroa de água que se abre em gotas */
const splash = (u, v, f) => {
  const [k, reach] = [[0.96, 10], [1, 15], [0.74, 20], [0.42, 24]][f];
  const drops = [[0, 1], [20, 0.9], [-22, 0.86], [41, 0.7], [-43, 0.74], [62, 0.5], [-60, 0.54]].map(([deg, far]) => {
    const a = (deg * PI) / 180;
    const [x, y] = [cos(a) * reach * far, sin(a) * reach * far];
    const r = [3.6, 3.2, 2.4, 1.7][f] * (0.75 + 0.35 * far);
    return max(disc(u - x, v - y, r) * 1.3, f < 3 ? beam(u, v, [x * 0.45, y * 0.45], [x, y], 1.3, r * 0.6) * 0.8 : 0);
  });
  return max(...drops, hoop(u - 2 - f * 2, v, 2 + f, 5 + f * 2.4, 1.5) * 0.9, disc(u, v, [6, 3, 0.1, 0.1][f]) * 1.2) * k;
};

/** Estrela de impacto: raios desiguais que saem do ponto atingido e se soltam dele */
const hit = (x, y, f, rays, size) => {
  const a = atan2(y, x);
  const d = hypot(x, y);
  const spike = abs(cos(a * rays * 0.5 + 0.6)) ** 7 * (0.72 + 0.28 * sin(a * 3 + 1));
  const [from, to, k] = [[0, 0.62, 1.7], [0.12, 1, 1.15], [0.5, 1.04, 0.62], [0.82, 1.08, 0.3]][f].map((n, i) => (i < 2 ? n * size : n));
  const along = d < from ? (d / max(from, 1)) ** 2 : max(0, 1 - (d - from) / max(1, to - from));
  return max(spike * along * k, f < 2 ? disc(x, y, size * [0.5, 0.34][f]) * 1.6 : 0);
};

/** Rastro de lâmina ou garra: um crescente de raio `r` que varre de `from` a `to` graus e se desfaz a partir da cauda */
const swipe = ({ r, thick, from, to }) => (u, v, f) => {
  const deg = (atan2(v, u) * 180) / PI;
  const t = ((deg - from + 360) % 360) / (to - from); // 0 = onde o golpe começou, 1 = onde está a lâmina
  if (t > 1) return 0;
  const inward = (r - hypot(u, v)) / (thick * sin(PI * (0.06 + 0.9 * t ** 1.4))); // 0 na borda de fora, 1 na de dentro
  if (inward < 0 || inward > 1) return 0;
  const torn = 0.5 * wobble(deg * 0.045, inward * 2.4, f * 1.7 + r);
  const gone = [0, 0.3, 0.58, 0.8][f] + torn * 0.35; // a cauda some primeiro, em farrapos
  if (t < gone) return 0;
  const lines = 0.74 + 0.26 * cos(inward * 15 + torn * 5); // riscos ao longo do movimento
  return (1 - inward) ** 1.4 * [2, 1.3, 0.8, 0.5][f] * (0.3 + 0.7 * t) * lines * (1 + torn);
};

const HEATS = { shot: ['fire', 'arc'], water: ['tide', 'coral', 'hex', 'gold', 'acid'] };
/** Clarões: `heats` = cores em que cada um sai */
const MUZZLES = {
  bullet: { size: 46, frames: 3, heats: HEATS.shot, field: bullet },
  shell: { size: 76, frames: 4, heats: HEATS.shot, field: shell },
  launch: { size: 64, frames: 4, heats: ['fire', 'arc', 'hex'], field: launch },
  arc: { size: 56, frames: 4, heats: ['arc'], field: arc },
  splash: { size: 58, frames: 4, heats: HEATS.water, field: splash },
};
/** Impactos: raio e quantos raios de luz */
const HITS = {
  hit: { size: 26, frames: 4, r: 10, rays: 7, heats: ['fire', 'arc', 'tide', 'coral', 'hex', 'gold', 'acid'] },
  bighit: { size: 54, frames: 4, r: 23, rays: 9, heats: ['arc', 'tide', 'fire'] },
};

/** Golpes: quem usa, alcance e cor */
const SWIPES = {
  // Espadão do Cavaleiro da Abominação e pinça da Carapaça (FormBoss); espada do Cavaleiro Caído
  great: { size: 232, r: 112, thick: 34, from: -118, to: 30, heats: ['fire', 'tide'] },
  blade: { size: 116, r: 55, thick: 15, from: -112, to: 34, heats: ['steel'] },
};

export const FLASHES = Object.fromEntries([
  ...Object.entries(MUZZLES).flatMap(([name, { size, frames, heats, field }]) =>
    heats.map((heat) => [`${name}-${heat}`, { turns: 'aim', frames, fps: 26, draw: (ang, f) => energy(size, ang, HEAT[heat], (u, v) => field(u, v, f)) }]),
  ),
  ...Object.entries(HITS).flatMap(([name, { size, frames, r, rays, heats }]) =>
    heats.map((heat) => [`${name}-${heat}`, { turns: 'still', frames, fps: 24, draw: (_, f) => energy(size, 0, HEAT[heat], (_u, _v, x, y) => hit(x, y, f, rays, r)) }]),
  ),
  ...Object.entries(SWIPES).flatMap(([name, { size, heats, ...arc }]) =>
    heats.map((heat) => [`swipe-${name}-${heat}`, { turns: 'side', frames: 4, fps: 20, draw: (_, f) => energy(size, 0, HEAT[heat], (u, v) => swipe(arc)(u, v, f)) }]),
  ),
]);
