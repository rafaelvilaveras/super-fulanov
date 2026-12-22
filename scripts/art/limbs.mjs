// Contas comuns de braços e mãos: cinemática inversa, bases locais e o ponto da mão de apoio na arma girada.
import { V, rad } from './sculpt.mjs';

/** Matriz (linhas) cujas colunas são os eixos a, b, c */
export const cols = (a, b, c) => [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]];

/** Cotovelo por cinemática inversa: do ombro S até a mão H, com a dobra puxada para `pole` */
export function ik(S, H, l1, l2, pole) {
  const d = V.sub(H, S);
  const u = V.norm(d);
  const L = Math.min(V.len(d), l1 + l2 - 0.05);
  const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = V.norm(V.sub(pole, V.mul(u, V.dot(pole, u))));
  return { elbow: V.add(S, V.add(V.mul(u, a), V.mul(p, h))), hand: V.add(S, V.mul(u, L)) };
}

/** Ponto da telha (mão de apoio, em coordenadas da arma) com o cabo em `pivot` e a arma girada `ang` graus */
export function forendAt([x, y], pivot, ang = 0) {
  const a = rad(ang);
  return [pivot[0] + x * Math.cos(a) - y * Math.sin(a), pivot[1] + x * Math.sin(a) + y * Math.cos(a), pivot[2] ?? 0];
}
