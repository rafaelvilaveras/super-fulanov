// Acordes que se encadeiam: cada voz anda o mínimo de um acorde para o outro, como um coro de verdade.

const pcOf = (m) => ((m % 12) + 12) % 12;

/**
 * Uma voicing por acorde, da voz mais aguda para a mais grave, com a primeira perto de `top` e as outras até `range` semitons
 * abaixo dela
 */
export function settle(chords, { top = 57, parts = 3, range = 12 } = {}) {
  let last = null;
  return chords.map((ch) => {
    const pool = [];
    for (let m = top + 5; m >= top - range - 3; m--) if (ch.pcs.includes(pcOf(m))) pool.push(m);
    let best = null;
    const pick = (list, from) => {
      if (list.length === parts) {
        const cost = price(ch, list, last, top, range);
        if (!best || cost < best.cost) best = { cost, list: [...list] };
        return;
      }
      for (let i = from; i < pool.length; i++) pick([...list, pool[i]], i + 1);
    };
    pick([], 0);
    return (last = best.list);
  });
}
function price(ch, list, last, top, range) {
  let cost = 0;
  // Faltou nota do acorde (a quinta falta sem fazer mal)
  const heard = new Set(list.map(pcOf));
  ch.pcs.forEach((pc, i) => !heard.has(pc) && (cost += i === 2 ? 4 : 12));
  // Vozes muito juntas embolam no grave; muito longe, soam como dois coros
  for (let i = 1; i < list.length; i++) {
    const gap = list[i - 1] - list[i];
    if (gap < 3) cost += (3 - gap) * (list[i] < 55 ? 5 : 2);
    if (gap > 9) cost += gap - 9;
  }
  cost += Math.abs(list[0] - top) * 0.6;
  if (list[0] - list.at(-1) > range) cost += (list[0] - list.at(-1) - range) * 2;
  if (last) {
    list.forEach((m, i) => (cost += Math.abs(m - last[i])));
    // Quintas e oitavas andando juntas: a polifonia vira uma voz só
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [pcOf(last[i] - last[j]), pcOf(list[i] - list[j])];
        if (a === b && (a === 0 || a === 7) && list[i] !== last[i]) cost += 3;
      }
  }
  return cost;
}
/** A melodia mais larga: na mesma velocidade de antes, enquanto a orquestra corre o dobro embaixo dela */
export const broad = (list, times = 2) => list.map((n) => ({ ...n, at: n.at * times, dur: n.dur * times }));
/** A melodia em outra oitava */
export const shift = (list, semitones) => list.map((n) => ({ ...n, m: n.m + semitones }));
/** Os compassos `from` a `to` de uma melodia, começando do zero */
export const slice = (list, beats, from, to) =>
  list
    .filter((n) => n.at >= from * beats - 1e-6 && n.at < to * beats - 1e-6)
    .map((n) => ({ ...n, at: n.at - from * beats, dur: Math.min(n.dur, to * beats - n.at) }));
