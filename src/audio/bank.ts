// Todos os sons do jogo, por nome. Nada aqui toca: `bake` devolve as amostras prontas (no worker, ver baker.ts) e quem
// toca é o systems/Audio.ts. O volume de cada som é o que o ouvido percebe, não o pico: a mixagem inteira fica aqui.
// Conferir com `pnpm check:sounds [filtro] [--desenha=pasta]`.

import { finish, Rng, setRate, type Sig, type Stereo } from './dsp';
import { echoOf } from './rooms';
import { BEDS, EMITTERS, OMENS } from './sounds/ambience';
import { BEASTS, stomp } from './sounds/beasts';
import { blast, buildUp, collapse, discharge, quake, slam, type BlastKind } from './sounds/blasts';
import * as body from './sounds/body';
import * as breakage from './sounds/breakage';
import * as chimes from './sounds/chimes';
import * as duel from './sounds/duel';
import * as guns from './sounds/guns';
import * as hits from './sounds/hits';
import * as passage from './sounds/passage';
import * as world from './sounds/world';

export interface Sound {
  make: (r: Rng) => Sig | Stereo;
  /** Volume percebido em dB: -10 é uma explosão na cara, -36 é um passo */
  loud: number;
  /** Versões sorteadas, para não repetir */
  takes: number;
  /** Quanto vai para o eco da sala */
  echo: number;
  /** Altura sorteada ao tocar (± fração) */
  sway: number;
  /** Som que não para */
  loop: boolean;
  /** Som abafado: metade das amostras basta */
  dull: boolean;
  /** Até onde se ouve (px do mundo) */
  reach: number;
}
/** Até onde se ouve cada família; as outras, 700 px */
const REACH: Record<string, number> = {
  gun: 1000, arc: 800, parry: 1100, execute: 1100, fury: 1100, fly: 480, bounce: 480, case: 280, collapse: 1500, quake: 2200, slam: 1200, discharge: 900,
  shatter: 800, step: 420, jump: 420, airjump: 460, land: 460, landhard: 620, item: 520, gate: 1300, sluice: 1800, save: 900, omen: 1100, vent: 420,
};

export const BANK: Record<string, Sound> = {};
type Extra = Partial<Omit<Sound, 'make' | 'loud' | 'takes'>>;
const add = (name: string, loud: number, takes: number, make: Sound['make'], extra: Extra = {}) => {
  BANK[name] = { make, loud, takes, echo: 0.25, sway: 0.03, loop: false, dull: false, reach: REACH[name.split('.')[0]] ?? 700, ...extra };
};
/** Os três níveis de uma arma */
const levels = (name: string, loud: number, takes: number, make: (r: Rng, lv: number) => Sig | Stereo, extra: Extra = {}) => {
  for (const lv of [0, 1, 2]) add(`${name}.${lv}`, loud + lv * 0.8, takes, (r) => make(r, lv), extra);
};
const LOOP: Extra = { loop: true, sway: 0, echo: 0.2 };

// ---------- armas
levels('gun.pistol', -22, 3, guns.pistol, { echo: 0.34 });
levels('gun.mg', -21, 6, guns.rifle, { echo: 0.2 });
levels('gun.shotgun', -14, 3, guns.shotgun, { echo: 0.4 });
levels('gun.dshotgun', -12, 2, guns.doubleShotgun, { echo: 0.45 });
levels('gun.grenade', -18, 3, guns.launcher, { echo: 0.3 });
levels('gun.rocket', -15.5, 2, guns.rocketLaunch, { echo: 0.36 });
levels('gun.rail', -12.5, 2, guns.rail, { echo: 0.5 });
levels('gun.plasma', -20, 5, guns.plasma, { echo: 0.2 });
levels('gun.disintegrator', -10.5, 1, guns.disintegrator, { echo: 0.5 });
levels('arc.loop', -25.5, 1, guns.arcLoop, LOOP);
levels('arc.start', -19, 2, guns.arcStart);
add('arc.end', -25, 2, guns.arcEnd, { echo: 0.4 });

// ---------- lâminas (Ato 2)
add('blade.light', -26, 6, duel.light, { sway: 0.07, echo: 0.14 });
add('blade.mid', -22.5, 5, duel.mid, { sway: 0.05, echo: 0.2 });
add('blade.twin', -25, 6, duel.twin, { sway: 0.07, echo: 0.14 });
add('blade.heavy', -19.5, 4, duel.heavy, { sway: 0.05, echo: 0.26 });
add('blade.thud', -18.5, 4, duel.thud, { sway: 0.05, echo: 0.3 });
add('blade.thrust', -22.5, 5, duel.thrust, { sway: 0.05, echo: 0.2 });
add('blade.reap', -22.5, 5, duel.reaping, { sway: 0.05, echo: 0.28 });
add('blade.saw', -23.5, 5, duel.saw, { sway: 0.05, echo: 0.2 });
add('blade.ember', -27, 4, duel.ember, { sway: 0.08, echo: 0.2 });
add('blade.bite', -21.5, 6, duel.bite, { sway: 0.07, echo: 0.14 });
add('blade.crush', -18, 4, duel.crush, { sway: 0.05, echo: 0.26 });
add('blade.cleave', -16, 3, duel.cleave, { sway: 0.04, echo: 0.3 });
add('blade.charge', -27, 2, duel.charge, { sway: 0.02 });
add('blade.ready', -23, 2, duel.ready, { sway: 0.01, echo: 0.45 });
add('blade.plunge', -22, 3, duel.plunge);
add('blade.pass', -19, 3, duel.pass, { echo: 0.32 });
add('blade.throw', -20.5, 3, duel.hurl, { echo: 0.3 });
add('blade.catch', -25, 3, duel.grip);
add('blade.stick', -20, 3, duel.stick, { echo: 0.36 });
add('blade.chain', -22, 3, duel.chain);
add('parry', -14, 3, duel.parry, { sway: 0.02, echo: 0.55 });
add('execute.start', -18, 2, duel.doom, { sway: 0.02, echo: 0.4 });
add('execute.end', -12.5, 2, duel.reap, { sway: 0.02, echo: 0.5 });
add('fury.full', -18, 1, duel.brim, { sway: 0, echo: 0.36 });
add('fury.loose', -11.5, 2, duel.rage, { sway: 0.02, echo: 0.5 });

// ---------- o braço da Abominação
add('flesh.out', -23, 4, duel.reach, { sway: 0.06, echo: 0.16 });
add('flesh.grab', -20.5, 4, duel.grab, { sway: 0.06, echo: 0.16 });
add('flesh.zip', -22, 2, duel.zip);
add('flesh.rip', -20, 5, duel.rip, { sway: 0.06, echo: 0.16 });
add('flesh.whirl', -22, 3, duel.whirl, { sway: 0.07 });
add('flesh.hurl', -19, 3, duel.sling, { echo: 0.3 });
add('flesh.bite', -17, 3, duel.chomp, { sway: 0.05 });
add('flesh.chew', -24, 5, duel.chew, { sway: 0.08, echo: 0.1 });
add('flesh.spit', -15.5, 3, duel.spit, { echo: 0.36 });
add('flesh.gnaw', -18, 3, duel.gnaw, { echo: 0.2 });
add('flesh.squeeze', -20.5, 4, duel.squeeze, { sway: 0.05, echo: 0.16 });
add('flesh.lash', -21, 3, duel.lash, { sway: 0.05 });
add('flesh.crack', -16, 3, duel.snapTip, { sway: 0.05, echo: 0.45, reach: 1000 });
add('flesh.suck', -22.5, 1, duel.suck, LOOP);
add('flesh.gulp', -20, 3, duel.gulp, { sway: 0.05, echo: 0.12 });
add('flesh.squirt', -20.5, 3, duel.squirt, { sway: 0.05 });
add('flesh.spray', -23, 1, duel.spray, LOOP);
add('flesh.sizzle', -28, 1, duel.sizzle, LOOP);

// ---------- o que voa
levels('fly.rocket', -27, 1, guns.rocketFlight, LOOP);
add('fly.orb', -23, 1, guns.orbFlight, LOOP);
add('bounce.steel', -28, 4, guns.grenadeBounce);
add('case.brass', -40, 5, guns.brassCase, { sway: 0.06, echo: 0.35 });
add('case.shell', -38, 3, guns.hullCase, { sway: 0.06, echo: 0.3 });

// ---------- explosões
for (const kind of ['fire', 'arc', 'tide', 'hex', 'acid', 'coral', 'gold', 'steel'] as BlastKind[])
  for (const size of [0, 1, 2] as const) {
    const loud = [-20.5, -12, -8.5][size] - (kind === 'acid' ? 2 : kind === 'steel' ? 1.5 : 0);
    add(`blast.${kind}.${size}`, loud, size === 2 ? 1 : 3, (r) => blast(r, kind, size), { echo: [0.25, 0.42, 0.55][size], reach: [800, 1200, 1700][size] });
  }
add('collapse', -14, 2, collapse, { echo: 0.4 });
add('quake', -17, 1, quake, { echo: 0.3 });
add('slam.1', -15, 2, (r) => slam(r, 1), { echo: 0.36 });
add('slam.2', -11, 2, (r) => slam(r, 2), { echo: 0.5 });
add('discharge', -15, 2, discharge, { echo: 0.4 });
add('buildup', -24, 2, buildUp, { sway: 0 });

// ---------- impactos
add('hit.stone', -29, 6, hits.stone, { sway: 0.06 });
add('hit.ricochet', -29, 4, hits.ricochet, { sway: 0.08, echo: 0.4 });
add('hit.metal', -25, 4, (r) => hits.metal(r), { sway: 0.06 });
add('hit.shield', -23, 4, (r) => hits.metal(r, 'plate', 1.5), { sway: 0.06, echo: 0.35 });
add('hit.bronze', -23, 3, hits.bronze, { sway: 0.03, echo: 0.5 });
add('hit.flesh', -25, 6, (r) => hits.flesh(r), { sway: 0.07, echo: 0.1 });
add('hit.rotten', -25, 5, hits.rotten, { sway: 0.07, echo: 0.1 });
add('hit.bone', -26, 4, hits.bone, { sway: 0.07 });
add('hit.shell', -25, 4, hits.shell, { sway: 0.06 });
add('hit.jelly', -26, 3, hits.jelly, { sway: 0.08, echo: 0.1 });
add('hit.mist', -28, 3, hits.mist, { sway: 0.08 });
add('hit.wood', -25, 4, hits.wood, { sway: 0.06 });
add('hit.skull', -19, 4, hits.skull, { echo: 0.2 });
add('gibs', -17.5, 4, hits.gibs, { echo: 0.2 });
add('shatter', -21, 3, hits.shatter, { echo: 0.3 });
add('spikes', -20, 3, hits.spikes);

// ---------- objetos do cenário se quebrando (systems/Clutter.ts), pela matéria
add('break.wood', -19.5, 5, breakage.wood, { sway: 0.05 });
add('break.clay', -20.5, 4, breakage.clay, { sway: 0.06 });
add('break.iron', -22, 3, breakage.iron, { sway: 0.04, echo: 0.35 });
add('break.glass', -21, 2, breakage.glass, { sway: 0.05 });
add('break.wax', -27, 3, breakage.wax, { sway: 0.05, echo: 0.15 });
add('break.bone', -21, 4, breakage.bones, { sway: 0.05 });
add('break.stone', -17, 3, breakage.rock, { sway: 0.04, echo: 0.36 });
add('break.cloth', -23.5, 3, breakage.cloth, { sway: 0.05, echo: 0.12 });
add('break.flesh', -20.5, 3, breakage.pod, { sway: 0.06, echo: 0.14 });
add('break.plant', -24, 3, breakage.spores, { sway: 0.06, echo: 0.4 });
add('break.strings', -21.5, 3, breakage.strings, { sway: 0.01, echo: 0.5 });
add('ward', -26, 3, hits.ward, { echo: 0.6 });

// ---------- objetos grandes que respondem a um golpe (systems/Swings.ts): o que tem nota não varia de altura
add('chime.bell', -15, 1, chimes.toll, { sway: 0, echo: 0.5, reach: 1800 });
add('chime.gong', -15.5, 2, chimes.gong, { sway: 0.01, echo: 0.55, reach: 1500 });
add('chime.groan', -27, 3, chimes.groan, { sway: 0.05, echo: 0.4 });
add('chime.iron', -20, 3, chimes.iron, { sway: 0.05, echo: 0.42, reach: 1000 });
add('chime.creak', -33, 4, chimes.creak, { sway: 0.08, echo: 0.3, reach: 560 });
add('chime.cage', -20, 3, chimes.cage, { sway: 0.05, echo: 0.42, reach: 1000 });
add('chime.rattle', -31, 4, chimes.rattle, { sway: 0.08, echo: 0.3, reach: 560 });
add('chime.brass', -22, 2, chimes.brass, { sway: 0.02, echo: 0.45, reach: 900 });
add('chime.lantern', -24, 3, chimes.lantern, { sway: 0.06, echo: 0.35 });
add('chime.buoy', -20, 2, chimes.buoy, { sway: 0.004, echo: 0.4, reach: 1300 });
add('chime.anvil', -18, 3, chimes.anvil, { sway: 0.02, echo: 0.42, reach: 1100 });
add('chime.horn', -15, 1, chimes.horn, { sway: 0.01, echo: 0.5, reach: 2000, dull: true });
add('chime.organ', -15.5, 1, chimes.organ, { sway: 0, echo: 0.5, reach: 1500 });
add('chime.clock', -17, 1, chimes.clock, { sway: 0, echo: 0.45, reach: 1400 });

// ---------- o corpo do jogador (seco no Ato 1, molhado no 2)
for (const [suffix, wet] of [['.dry', false], ['.wet', true]] as const) {
  add(`step${suffix}`, -34.5, 8, (r) => body.step(r, wet), { sway: 0.06, echo: 0.22 });
  add(`jump${suffix}`, -31, 4, (r) => body.jump(r, wet), { echo: 0.15 });
  add(`airjump${suffix}`, -26, 3, (r) => body.airJump(r, wet));
  add(`land${suffix}`, -29, 4, (r) => body.land(r, wet, false), { echo: 0.2 });
  add(`landhard${suffix}`, -23, 3, (r) => body.land(r, wet, true));
  add(`hurt${suffix}`, -18, 5, (r) => body.hurt(r, wet), { echo: 0.12 });
  add(`death${suffix}`, -13, 2, (r) => body.death(r, wet), { echo: 0.4 });
}
add('dash', -21, 3, body.dash);
add('plunge', -21, 3, (r) => body.plunge(r, true));
add('surface', -26, 3, (r) => body.plunge(r, false));
add('stroke', -32, 4, body.stroke, { sway: 0.08 });
add('choke', -21, 3, body.choke, { echo: 0.1 });
add('gasp', -25, 2, body.gasp, { echo: 0.1 });
add('heartbeat', -25, 1, () => body.heartbeat(), { sway: 0, echo: 0 });
add('draw.light', -30, 3, (r) => guns.draw(r, 0.9), { echo: 0.12 });
add('draw.heavy', -28, 3, (r) => guns.draw(r, 1.7), { echo: 0.12 });
add('draw.energy', -29, 3, (r) => guns.drawEnergy(r, 1.2), { echo: 0.12 });
for (const [voice, hz] of [['mid', 960], ['twin', 1780], ['heavy', 560], ['thrust', 1240], ['reap', 780], ['saw', 1500]] as const)
  add(`draw.steel.${voice}`, -27, 3, (r) => duel.drawSteel(r, hz), { echo: 0.2 });
add('draw.flesh', -27, 4, duel.morph, { echo: 0.12 });
add('dry', -32, 2, guns.dryFire, { echo: 0.1 });

// ---------- monstros
for (const [kind, acts] of Object.entries(BEASTS))
  for (const [act, cry] of Object.entries(acts))
    // Resmungo só de perto; urro de chefe enche a fase
    add(`beast.${kind}.${act}`, cry.loud, cry.takes, cry.make, { sway: 0.05, echo: act === 'idle' ? 0.4 : 0.32, reach: act === 'idle' ? 520 : cry.loud > -14 ? 2400 : 760 });
add('stomp.1', -31, 4, (r) => stomp(r, 1), { echo: 0.2 });
add('stomp.2', -25, 4, (r) => stomp(r, 2.4), { echo: 0.25 });
add('swing.1', -28, 3, (r) => hits.swing(r, 1), { echo: 0.12 });
add('swing.2', -25, 3, (r) => hits.swing(r, 2), { echo: 0.15 });

// ---------- o mundo
add('gate.open', -18, 1, world.gateOpen, { echo: 0.4 });
add('gate.shut', -13, 1, world.gateShut, { echo: 0.45 });
add('lever', -20, 1, world.lever, { echo: 0.36 });
add('rune', -18, 1, world.rune, { sway: 0, echo: 0.6 });
add('secret', -18, 1, world.secret, { sway: 0, echo: 0.6 });
add('key', -21, 1, world.key, { sway: 0, echo: 0.5 });
add('locked', -24, 2, world.locked);
add('pad.dry', -20, 2, (r) => world.pad(r, false));
add('pad.wet', -20, 2, (r) => world.pad(r, true));
add('item.ammo', -23, 3, world.ammo);
add('item.heal', -22, 2, world.heal);
add('item.fury', -21, 2, duel.furyItem);
add('item.meat', -22, 3, duel.meatItem);
add('item.armor', -21, 2, world.plates);
add('item.weapon', -16.5, 1, world.weapon, { sway: 0, echo: 0.45 });
add('item.relic', -16, 1, world.relic, { sway: 0, echo: 0.5 });
add('item.power', -17, 1, world.power, { sway: 0, echo: 0.4 });
add('save', -16.5, 1, world.save, { sway: 0, echo: 0.55 });
add('sluice', -16, 1, world.sluice, { sway: 0, echo: 0.35 });
add('vent', -23, 3, world.vent);
add('toll', -16, 1, world.toll, { sway: 0, echo: 0.5 });
add('frag', -20, 2, world.frag);

// ---------- a passagem entre as fases
add('passage.burn', -17, 1, passage.burn, { echo: 0.3 });
add('passage.flood', -16, 1, passage.flood, { echo: 0.35 });
add('passage.medal', -15, 1, passage.medal, { sway: 0, echo: 0.5 });
add('passage.seal', -17, 1, passage.seal, { sway: 0, echo: 0.5 });
add('passage.links', -20, 1, passage.links, { sway: 0, echo: 0.5 });

// ---------- menus
add('ui.tick', -31, 4, world.tick, { echo: 0.1 });
add('ui.confirm', -21, 2, world.confirm, { echo: 0.4 });
add('ui.back', -26, 2, world.back);
add('ui.notice', -25, 1, () => world.notice(), { sway: 0, echo: 0.5 });

// ---------- o ar de cada lugar
for (const [name, make] of Object.entries(BEDS)) add(`bed.${name}`, -47, 1, make, { ...LOOP, echo: 0, dull: true });
for (const [name, make] of Object.entries(EMITTERS)) add(`near.${name}`, name === 'torch' ? -42 : -36, 1, make, { ...LOOP, echo: 0.15, reach: name === 'torch' ? 240 : 420 });
const OMEN_LOUD: Record<string, number> = { drip: -37, whisper: -43, moan: -38, thunder: -29, choir: -38, whale: -34, foghorn: -34, rats: -43, crow: -37, gull: -39, pulse: -33 };
for (const [name, make] of Object.entries(OMENS)) add(`omen.${name}`, OMEN_LOUD[name] ?? -37, name === 'drip' ? 8 : 3, make, { sway: 0.05, echo: 0.9 });

/** Uma versão pronta de um som, na taxa pedida (`room.<lugar>` = o eco dele) */
export function bake(name: string, take: number, rate: number): { channels: Sig[]; rate: number } {
  if (name.startsWith('room.')) {
    setRate(rate);
    return { channels: echoOf(name.slice(5)), rate };
  }
  const s = BANK[name];
  const hz = s.dull ? rate / 2 : rate;
  setRate(hz);
  const made = s.make(new Rng(`${name}#${take}`));
  const channels = Array.isArray(made) ? made : [made];
  finish(channels, s.loud, s.loop);
  return { channels, rate: hz };
}
