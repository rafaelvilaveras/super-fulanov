// Ruído e curvas usados por todo o cenário (determinísticos: a mesma planta sempre gera a mesma imagem).
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Número de 0 a 1 para um ponto inteiro */
export function hash(x, y, seed = 0) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
/** Ruído suave; `cell` = tamanho das manchas em px */
export function noise(x, y, cell, seed) {
  const gx = x / cell;
  const gy = y / cell;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  let fx = gx - x0;
  let fy = gy - y0;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
/** Soma de ruídos cada vez mais finos */
export function fbm(x, y, cell, seed, octaves = 3) {
  let [v, amp, total] = [0, 0.5, 0];
  for (let i = 0; i < octaves; i++) {
    v += noise(x, y, cell / (1 << i), seed + i * 17) * amp;
    total += amp;
    amp *= 0.5;
  }
  return v / total;
}
/** Ruído suave (célula de 1) que se repete a cada `period` no segundo eixo: animações em ciclo */
export function looped(x, y, period, seed) {
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  let [fx, fy] = [x - x0, y - y0];
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const wrap = (v) => ((v % period) + period) % period;
  const at = (i, j) => hash(x0 + i, wrap(y0 + j), seed);
  return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
}
