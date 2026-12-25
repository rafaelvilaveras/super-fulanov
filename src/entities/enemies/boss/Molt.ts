import Phaser from 'phaser';
import { GHOST_ALPHA } from '../../../data/bosses';
import { bossMusic, play } from '../../../systems/Audio';
import { fxOf, heatColor } from '../../../systems/Fx';
import { lightingOf } from '../../../systems/Lighting';
import { during, FRAME, type Script } from '../../../systems/Script';
import type { FormBoss } from '../FormBoss';

// As cenas dos chefes, em roteiros: acordar, trocar de forma e morrer. Os quadros das passagens vêm de
// scripts/art/molt.mjs. Durante uma cena ninguém se fere: os tiros se desfazem, os lacaios caem e o jogador fica livre.

const { FloatBetween: between, Linear: mix, Clamp: clamp } = Phaser.Math;
const TAU = Math.PI * 2;
const outward = (k: number) => 1 - (1 - k) ** 2;

/** Do guerreiro ao corpo: quadros em que cambaleia (com os ms de cada um), os que incham e os que nascem; e a pose do urro */
const MOLT = {
  abomination: {
    stagger: [
      [0, 240],
      [1, 330],
      [2, 520],
    ],
    swell: [3, 4, 5, 6],
    born: [7, 8],
    roar: 'roar',
    crack: 'hit.shield',
  },
  tidemother: {
    stagger: [
      [0, 240],
      [1, 360],
      [2, 640],
    ],
    swell: [3, 4, 5],
    born: [6, 7],
    roar: 'scream',
    crack: 'hit.bronze',
  },
} as const;
const partsOf = (boss: FormBoss) => MOLT[boss.kind as keyof typeof MOLT];

// ---------- peças ----------
const heatOf = (boss: FormBoss) => boss.look.heat;
const glow = (boss: FormBoss, r: number, life: number) => {
  const { x, y } = boss.body.center;
  lightingOf(boss.scene)?.flash(x, y, r, life, heatColor(heatOf(boss)));
};

/** Treme no lugar durante `ms` */
function* shiver(boss: FormBoss, ms: number, px: number): Script {
  yield* during(ms, () => boss.tremble(px));
  boss.still();
}

/** Nome na tela enquanto a barra enche; depois, a luta */
function* introduce(boss: FormBoss): Script {
  const { name, line, heat } = boss.look;
  boss.ctx.cinema.card(name, line, heat);
  yield* boss.fill(1000);
  yield 420;
  boss.engage();
}

/** Começo de toda passagem: o golpe pesa, os tiros somem, a câmera vem e quem está no ar cai */
function* curtain(boss: FormBoss): Script {
  const { cinema, combat } = boss.ctx;
  cinema.freeze(130);
  cinema.begin(boss);
  combat.hush();
  boss.cry('die');
  bossMusic.fall();
  glow(boss, 260, 600);
  boss.shock(170, 460);
  boss.shake(420, 0.014);
  boss.body.setVelocity(0, boss.body.allowGravity ? boss.body.velocity.y : 0);
  if (!boss.body.allowGravity || boss.onFloor) return;
  boss.pose('fall');
  for (let t = 0; t < 1600 && !boss.onFloor;) t += yield FRAME;
  boss.thud();
}

/** Empurra o jogador que está colado, sem ferir */
function shove(boss: FormBoss) {
  const { player } = boss;
  const dx = player.x - boss.x;
  if (Math.hypot(dx, player.y - boss.y) < 190) player.shove((dx < 0 ? -1 : 1) * 440, -340);
}

/** Luz e grãos que sobem de uma faixa do chão */
function rise(boss: FormBoss, x: number, y: number, wide: number, dt: number) {
  const fx = fxOf(boss.scene);
  const heat = boss.cast.phantom.heat;
  if (Math.random() < dt / 16)
    fx?.pixels.mote({
      kind: 'mote',
      heat,
      x: x + between(-wide, wide),
      y,
      vx: between(-18, 18),
      vy: between(-150, -50),
      life: between(600, 1200),
      size: Math.random() < 0.3 ? 2 : 1,
    });
  if (Math.random() < dt / 60)
    fx?.puff('p', 'dust', x + between(-wide, wide), y + between(-4, 8), {
      depth: boss.depth + 1,
      tint: heatColor(heat),
      alpha: 0.7,
      vx: between(-16, 16),
      vy: between(-90, -36),
    });
}

/** Feixes de luz que saem de dentro do corpo e se abrem, cada um na sua hora */
function rays(boss: FormBoss, ms: number) {
  const beams = Array.from({ length: 12 }, (_, i) => ({
    a: ((i + between(-0.3, 0.3)) / 12) * TAU,
    turn: between(-0.3, 0.3),
    from: between(0, 0.65),
    long: between(130, 300),
    wide: between(4, 9),
  }));
  const heat = heatOf(boss);
  const { center } = boss.body;
  fxOf(boss.scene)?.pixels.paint('glow', ms, (pen, k) => {
    for (const b of beams) {
      const t = clamp((k - b.from) / (1 - b.from), 0, 1);
      if (!t) continue;
      const a = b.a + b.turn * k;
      const long = b.long * outward(t);
      pen.band(
        center.x,
        center.y,
        center.x + Math.cos(a) * long,
        center.y + Math.sin(a) * long,
        b.wide,
        (along, off) => {
          const w = 1 + (b.wide - 1) * (along / long);
          return Math.abs(off) > w ? 0 : (0.85 - 0.7 * (along / long)) * (1 - (Math.abs(off) / w) * 0.55) * (0.4 + 0.6 * t);
        },
        heat,
      );
    }
  });
}

// ---------- cenas ----------
/** Acorda: o guerreiro se levanta, urra e o nome aparece */
export function* awaken(boss: FormBoss): Script {
  boss.ctx.cinema.begin(boss);
  bossMusic.wake(boss.kind);
  boss.face();
  yield 420;
  boss.pose('wake');
  play(partsOf(boss).crack, boss, { pitch: 0.8 });
  yield 900;
  boss.bellow('roar');
  bossMusic.open();
  boss.shock(150, 480);
  yield* introduce(boss);
}

/** 1 → 2: o corpo incha até estourar o que o guerreiro vestia, e o que nasce é o corpo original */
export function* burst(boss: FormBoss): Script {
  const { cast, ctx } = boss;
  const { stagger, swell, born, roar, crack } = partsOf(boss);
  const fx = fxOf(boss.scene);
  const { heat } = cast.beast;
  yield* curtain(boss);
  for (const [frame, ms] of stagger) {
    boss.show(cast.molt, frame);
    yield* shiver(boss, ms, frame ? 0.4 : 1.6);
  }
  boss.thud();
  // Incha aos trancos; vai saindo de perto da parede, porque o corpo novo é bem mais largo
  const from = boss.x;
  const to = boss.within(boss.x, boss.y, cast.beast.body).x;
  for (let i = 0; i < swell.length; i++) {
    const k = i / (swell.length - 1);
    const hold = (frame: number, ms: number) => {
      boss.show(cast.molt, frame);
      return shiver(boss, ms, 0.8 + k * 2);
    };
    const { x, y } = boss.body.center;
    play(crack, boss, { pitch: 1.05 - k * 0.35 });
    play('gibs', boss, { vol: 0.35 + k * 0.3, pitch: 0.8 });
    glow(boss, 90 + k * 90, 260);
    boss.shake(160, 0.004 + k * 0.006);
    fx?.sparks(x, y, heat, 6 + i * 4, { speed: [90, 260 + k * 160] });
    if (cast.shards === 'aco')
      ctx.combat.show({ k: 'blood', x: Math.round(x), y: Math.round(y), dx: between(-1, 1), dy: -0.6, n: 5 + i * 3, c: boss.blood });
    boss.setX(mix(from, to, (i + 1) / swell.length));
    yield* hold(swell[i], 200);
    if (i) yield* hold(swell[i - 1], 80);
    yield* hold(swell[i], 230 - i * 20);
  }
  yield* shiver(boss, 380, 3.6);

  // Estoura
  const { x, y } = boss.body.center;
  const at = { x: Math.round(x), y: Math.round(y) };
  ctx.cinema.freeze(100);
  boss.wear(2);
  boss.show(cast.molt, born[0]);
  ctx.combat.show({ k: 'gibs', ...at, n: 14, c: boss.blood });
  ctx.combat.show({ k: 'shards', ...at, n: 16, of: cast.shards });
  ctx.combat.show({ k: 'boom', ...at, r: 126, h: heat });
  boss.shock(330, 640);
  boss.shake(700, 0.02);
  fxOf(boss.scene)?.veil(0xffd8a8, 0.5, 260);
  shove(boss);
  yield 340;
  boss.show(cast.molt, born[1]);
  yield 320;
  boss.bellow(roar);
  bossMusic.form(2);
  yield* introduce(boss);
}

/** 2 → 3: a luz sai pela boca, o corpo murcha e o fantasma sobe da carcaça, que fica no chão */
export function* exhale(boss: FormBoss): Script {
  const { cast, scene } = boss;
  yield* curtain(boss);
  const breath = (ms: number, px: number) =>
    during(ms, (_k, dt) => {
      boss.tremble(px);
      rise(boss, boss.x + boss.dir * 26, boss.y - 70, 14, dt * 2);
    });
  play('buildup', boss, { vol: 1.2, pitch: 0.8 });
  for (const [frame, ms, px] of [
    [0, 300, 1.4],
    [1, 380, 1.8],
    [2, 620, 2.6],
  ] as const) {
    boss.show(cast.husk, frame);
    glow(boss, 110 + frame * 50, ms);
    yield* breath(ms, px);
  }
  boss.still();
  for (const [frame, ms] of [
    [3, 190],
    [4, 230],
    [5, 120],
  ] as const) {
    boss.show(cast.husk, frame);
    yield ms;
  }
  boss.thud();
  play('gibs', boss, { vol: 0.8, pitch: 0.7 });
  yield 240;
  boss.show(cast.husk, 6);
  yield 620; // silêncio

  // A carcaça vira cenário; dela sobe o fantasma
  const husk = scene.add
    .image(boss.x, boss.y, boss.texture.key, boss.frame.name)
    .setOrigin(boss.originX, boss.originY)
    .setFlipX(boss.flipX)
    .setDepth(boss.depth - 0.5);
  lightingOf(scene)?.shade?.(husk);
  const [x, y] = [boss.x, boss.y];
  boss.wear(3);
  boss.setAlpha(0);
  boss.pose('float');
  boss.body.enable = false; // por dentro da carcaça e do chão
  play('discharge', boss, { vol: 0.7, pitch: 0.6 });
  yield* during(1300, (k, dt) => {
    boss.setPosition(x, y + 26 - 92 * outward(k)).setAlpha(GHOST_ALPHA * Math.min(1, k * 1.4));
    rise(boss, x, y - 8, 46, dt * 2.4);
  });
  boss.body.enable = true;
  boss.body.reset(boss.x, boss.y);
  boss.pose('gather');
  yield 320;
  boss.bellow('cast');
  bossMusic.form(3);
  boss.shock(280, 620);
  glow(boss, 260, 700);
  yield 220;
  boss.pose('float');
  yield* introduce(boss);
}

/** 3 → fim: convulsão com luz saindo de dentro, e o fantasma se desfaz */
export function* vanish(boss: FormBoss): Script {
  const { cast, ctx, scene } = boss;
  const { heat } = cast.phantom;
  const fx = fxOf(scene);
  yield* curtain(boss);
  const { center } = boss.body;
  rays(boss, 1750);
  play('buildup', boss, { vol: 1.4, pitch: 0.65 });
  for (let i = 0; i < 12; i++) {
    boss.show(cast.end, i % 2);
    boss.setAlpha(GHOST_ALPHA + (1 - GHOST_ALPHA) * (i / 11));
    if (i % 2) {
      glow(boss, 90 + i * 14, 200);
      fx?.sparks(center.x, center.y, heat, 6, { speed: [120, 300] });
    }
    yield* shiver(boss, 170 - i * 7, 1 + i * 0.22);
  }
  yield 140;
  // Desfaz-se: estouro só de luz, e o que era ele sobe em grãos
  ctx.cinema.freeze(110);
  ctx.combat.show({ k: 'boom', x: Math.round(center.x), y: Math.round(center.y), r: 110, h: heat });
  play('discharge', boss, { pitch: 0.7 });
  bossMusic.end();
  boss.shock(420, 900);
  boss.shake(900, 0.016);
  glow(boss, 380, 1100);
  fxOf(boss.scene)?.veil(heatColor(heat), 0.75, 420);
  for (let frame = 2; frame <= 8; frame++) {
    boss.show(cast.end, frame);
    yield* during(120 + frame * 9, (_k, dt) => {
      if (Math.random() < dt / 9)
        fx?.pixels.mote({
          kind: 'mote',
          heat,
          x: center.x + between(-30, 30),
          y: center.y + between(-46, 40),
          vx: between(-26, 26),
          vy: between(-90, -16),
          life: between(700, 1700),
          size: Math.random() < 0.25 ? 2 : 1,
        });
    });
  }
  boss.setVisible(false);
  yield 900;
  ctx.cinema.end();
  boss.perish();
}
