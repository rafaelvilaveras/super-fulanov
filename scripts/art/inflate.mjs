// Enche de volume um desenho plano de arma (pincel limb/blob/tube/dot/line): caixas com quina, tubos e cones.
// Usado pelas armas velhas dos mortos (undead.mjs) e pelas skins do cheat MARINE (marine.mjs).
import { rotM } from './sculpt.mjs';

/**
 * Desenha `shape.paint(pincel, t)` no modelo com o cabo em `pivot`, girado `ang` graus.
 * roll = quanto o topo vira para quem olha; lights = cores de ponto que brilham no escuro.
 */
export function inflate(m, shape, t, pivot, ang = 0, { roll = 16, lights = new Set() } = {}) {
  m.push(rotM(0, 0, ang), [pivot[0], pivot[1], pivot[2] ?? 0]);
  m.push(rotM(roll, 0, 0));
  let i = 0;
  const depth = (r) => Math.min(1.7, r * 0.8) + i++ * 0.035;
  const P2 = (a) => [a[0], a[1], 0];
  const p = {
    limb: (a, b, r, mt) => {
      const d = depth(r);
      m.part(mt, {}, (g) =>
        Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01
          ? g.ball(P2(a), [r, r, d])
          : g.cone([a[0], a[1], 0], [b[0], b[1], 0], Math.max(0.5, r)),
      );
    },
    blob: (x, y, rx, ry, mt) => {
      const d = Math.max(depth(Math.min(rx, ry)), ry * 0.75);
      m.part(mt, {}, (g) => g.ball([x, y, 0], [Math.max(0.6, rx), ry, d]));
    },
    tube: (a, b, radii, mt) => {
      const same = radii.every((r) => r === radii[0]);
      const d = depth(Math.max(...radii));
      m.part(mt, {}, (g) => {
        if (same) {
          const dx = b[0] - a[0],
            dy = b[1] - a[1],
            L = Math.hypot(dx, dy) / 2,
            rr = Math.max(0.5, radii[0]);
          g.box([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], [L + 0.4, rr, Math.max(0.5, d)], Math.min(0.55, rr * 0.5), [
            0,
            0,
            (Math.atan2(dy, dx) * 180) / Math.PI,
          ]);
        } else
          for (let k = 0; k < radii.length - 1; k++) {
            const q = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0];
            g.cone(q(k / (radii.length - 1)), q((k + 1) / (radii.length - 1)), Math.max(0.5, radii[k]), Math.max(0.5, radii[k + 1]));
          }
      });
    },
    dot: (x, y, c) => m.spot([x, y, 1.8], c, { glow: lights.has(c), bias: 3 }),
    line: (a, b, c) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.6) || 1;
      for (let k = 0; k <= n; k++) m.spot([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, 1.8], c, { glow: lights.has(c), bias: 3 });
    },
  };
  shape.paint(p, t);
  m.pop();
  m.pop();
}
