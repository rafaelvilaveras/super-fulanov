// Reduz a quantidade de cores de uma imagem para ela caber num PNG com paleta (bem menor): as cores mais raras viram a
// mais parecida entre as que ficam.
const channels = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

/**
 * px = Uint32Array 0xAARRGGBB. Uma cor só vira outra do mesmo tipo (`kind(cor)`), e a mais comum de cada tipo sempre
 * fica; transparente nunca muda. Devolve uma cópia com no máximo `max` cores.
 */
export function limitColors(px, max = 256, kind = () => 0) {
  const count = new Map();
  for (const c of px) count.set(c, (count.get(c) ?? 0) + 1);
  if (count.size <= max) return px;
  const order = [...count.keys()].filter((c) => c >>> 24).sort((a, b) => count.get(b) - count.get(a));
  const first = new Map();
  for (const c of order) if (!first.has(kind(c))) first.set(kind(c), c);
  const lead = new Set(first.values());
  const queue = [...lead, ...order.filter((c) => !lead.has(c))];
  const room = max - (count.has(0) ? 1 : 0);
  const kept = queue.slice(0, room).map((c) => ({ c, kind: kind(c), rgb: channels(c) }));
  const swap = new Map();
  for (const c of queue.slice(room)) {
    const [r, g, b] = channels(c);
    let [best, near] = [c, Infinity];
    for (const other of kept) {
      if (other.kind !== kind(c)) continue;
      const d = (r - other.rgb[0]) ** 2 * 2 + (g - other.rgb[1]) ** 2 * 4 + (b - other.rgb[2]) ** 2;
      if (d < near) [best, near] = [other.c, d];
    }
    swap.set(c, best);
  }
  return px.map((c) => swap.get(c) ?? c);
}
