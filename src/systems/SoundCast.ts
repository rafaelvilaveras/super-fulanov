// Que sons cada cena pode precisar, do mais ao menos urgente: ficam prontos antes (audio/baker.ts) para tocar na hora.
// Esquecer um não o cala: ele é feito quando pedido, e só a primeira vez pode se perder.

import type { Arsenal } from '../combat/Arsenal';
import type { MonsterKind } from '../data/monsters';
import { actOf } from '../data/rooms';
import { GUN_IDS, inAct, isGun, weaponAct, type GunId, type WeaponId } from '../data/weapons';
import { prepare } from './Audio';
import { airOf, type Air } from './Ambience';
import { drawSound } from './BodySounds';

const BODY = ['step', 'jump', 'airjump', 'land', 'landhard', 'hurt', 'death'];
/** Armas de fogo dos mortos armados e as outras vozes dos chefes */
const KIT: Partial<Record<MonsterKind, string[]>> = {
  gunner: ['gun.shotgun.0', 'case.shell'],
  sentry: ['gun.mg.0', 'case.brass'],
  herald: ['gun.rocket.0', 'fly.rocket.0'],
  jelly: ['buildup', 'discharge'],
  abomination: ['beast.abomknight', 'beast.abomspecter', 'slam', 'quake', 'buildup', 'discharge', 'blast.hex', 'bounce.steel'],
  tidemother: ['beast.tidecarapace', 'beast.tidelament', 'slam', 'near.current', 'vent', 'buildup', 'discharge'],
};
/** Voo, quique e cápsula de cada arma */
const GUN_KIT: Partial<Record<GunId, (lv: number) => string[]>> = {
  pistol: () => ['case.brass'],
  mg: () => ['case.brass'],
  shotgun: () => ['case.shell'],
  dshotgun: () => ['case.shell'],
  grenade: () => ['bounce.steel'],
  rocket: (lv) => [`fly.rocket.${lv}`],
  disintegrator: () => ['fly.orb'],
};
/** Lâminas e braço dividem os mesmos sons: eles vão juntos, com o corpo (`sceneSounds`) */
function weaponSounds(id: WeaponId, lv: number): string[] {
  if (!isGun(id)) return [drawSound(id)];
  if (id === 'lightning') return [`arc.loop.${lv}`, `arc.start.${lv}`, 'arc.end'];
  return [`gun.${id}.${lv}`, ...(GUN_KIT[id]?.(lv) ?? [])];
}

/** Todas as armas do PvP */
export const arenaGuns = () => GUN_IDS.flatMap((id) => weaponSounds(id, 0));

/** O que não é arma do jogador: corpo, impactos, monstros, explosões, peças da fase, ar do lugar */
export function sceneSounds(act: number, monsters: string[], air: Air): string[] {
  const suffix = act === 2 ? 'wet' : 'dry';
  const kinds = [...new Set(monsters)] as MonsterKind[];
  return [
    ...BODY.map((name) => `${name}.${suffix}`),
    'hit', 'gibs',
    ...(act === 2 ? ['blade', 'flesh', 'parry', 'dash', 'execute', 'fury', 'slam', 'plunge', 'surface', 'stroke'] : ['draw.light', 'draw.heavy', 'draw.energy']),
    ...kinds.flatMap((kind) => [`beast.${kind}`, ...(KIT[kind] ?? [])]),
    'stomp', 'swing', 'slam.1', `bed.${air.place}`, 'near.torch',
    ...(act === 2 ? ['blast.tide', 'blast.hex', 'blast.acid', 'blast.coral', 'near.current', 'near.ventColumn', 'near.cascade'] : ['blast.fire', 'blast.arc', 'blast.acid.0', 'blast.steel', 'near.lava']),
    'item', 'shatter', 'spikes', 'ward', `pad.${suffix}`, 'collapse', 'dry', 'heartbeat', 'ui',
    'save', 'gate', 'lever', 'rune', 'key', 'locked', 'secret', 'passage',
    ...(act === 2 ? ['choke', 'gasp', 'vent', 'sluice', 'quake', 'blast.gold'] : []),
    ...[...air.omens, ...(air.storm ? ['thunder'] : [])].map((omen) => `omen.${omen}`),
  ];
}

/** Nos menus: os sons deles e, enquanto se escolhe, os do lugar aonde se vai em seguida */
export const readyMenus = (next: string, guns: string[] = []) => prepare(['ui', ...guns, ...sceneSounds(actOf(next), [], airOf(next))]);

/** Deixa prontos os sons das armas de agora e o `rest`; arma ou nível novo entra na lista na hora */
export function keepReady(arsenal: Arsenal, rest: string[]) {
  let last = '';
  const refresh = () => {
    const guns = arsenal.list().filter(({ id }) => inAct(id, weaponAct())).flatMap(({ id, level }) => weaponSounds(id, level));
    const all = guns.join();
    if (all === last) return;
    last = all;
    prepare([...guns, ...rest]);
  };
  arsenal.on('change', refresh);
  refresh();
}
