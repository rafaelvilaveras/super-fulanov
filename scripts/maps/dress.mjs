// Decoração de corredor: tochas, nichos, crânios, sangue e correntes espalhados a cada 9 tiles.
// `floor` = linha do piso (sólido); `top` = primeira linha livre do corredor; `seed` varia o padrão.
export function dress(m, x0, x1, floor, top, seed) {
  for (let x = x0 + 3; x < x1 - 2; x += 9) {
    const r = (x * 7 + seed) % 5;
    if (r === 0) m.torch(x, floor - 3);
    if (r === 1) m.alcove(x, floor - 1);
    if (r === 2) m.skull(x, floor - 1);
    if (r === 3) m.blood(x, floor - 1);
    if (r === 4 && floor - top > 4) m.chain(x, top, 3);
  }
}
