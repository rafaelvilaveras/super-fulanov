// O ar de cada mapa: um leito que nunca para, sons soltos que vêm de fora da tela e o que faz barulho onde está (tochas,
// lava, ácido, correntes, respiradouros). Também diz à mesa de som o eco do lugar e o que é parede.

import Phaser from 'phaser';
import type { Bed, Emitter, Omen } from '../audio/sounds/ambience';
import { clearLine } from '../combat/Combat';
import { hold, listen, play, type Spot } from './Audio';
import type { Area, Room } from './Rooms';

export interface Air {
  /** Leito e eco (audio/rooms.ts tem os mesmos nomes) */
  place: Bed;
  omens: Omen[];
  /** Relampeja (systems/Weather.ts): o trovão tem hora certa, não é sorteado */
  storm?: boolean;
}
const AIRS: Record<string, Air> = {
  campo: { place: 'ruins', omens: ['crow', 'bell', 'whisper', 'settle'] },
  cripta: { place: 'crypt', omens: ['drip', 'settle', 'moan', 'whisper', 'rats'] },
  masmorras: { place: 'dungeon', omens: ['chain', 'clang', 'moan', 'rats', 'drip'] },
  catedral: { place: 'nave', omens: ['bell', 'choir', 'whisper', 'crow', 'settle'] },
  fosso: { place: 'pit', omens: ['drip', 'settle', 'moan', 'chain', 'whisper'] },
  fundicao: { place: 'forge', omens: ['anvil', 'steam', 'clang', 'chain'] },
  claustro: { place: 'cloister', omens: ['crow', 'bell', 'whisper', 'settle'] },
  covil: { place: 'lair', omens: ['slither', 'moan', 'belch'] },
  ressaca: { place: 'harbor', omens: ['gull', 'creak', 'whale', 'buoy'] },
  porto: { place: 'harbor', omens: ['creak', 'buoy', 'gull', 'foghorn'], storm: true },
  canais: { place: 'canal', omens: ['drip', 'belch', 'rats', 'creak'] },
  mercado: { place: 'market', omens: ['creak', 'buoy', 'belch', 'drip', 'bell'] },
  farol: { place: 'storm', omens: ['foghorn', 'gull', 'creak'], storm: true },
  cisternas: { place: 'cistern', omens: ['drip', 'belch', 'moan', 'whale'] },
  palacio: { place: 'palace', omens: ['choir', 'whisper', 'drip', 'bell'] },
  fenda: { place: 'rift', omens: ['whale', 'pulse', 'belch', 'whisper'] },
  ruinas: { place: 'ruins', omens: ['crow', 'thunder', 'settle'] },
  profunda: { place: 'dungeon', omens: ['chain', 'drip', 'moan', 'rats', 'settle'] },
  'arena-01': { place: 'palace', omens: ['drip', 'whale', 'chain', 'settle'] },
  training: { place: 'cloister', omens: ['crow', 'creak', 'bell', 'settle'] },
};
/** Os mapas sem ar próprio (os de teste) soam como as Masmorras */
export const airOf = (room: string): Air => AIRS[room] ?? AIRS.masmorras;

/** Entre um som solto e outro (ms), e a que distância do meio da tela ele acontece */
const OMEN_MS = [6000, 16000] as const;
const OMEN_FAR = [360, 640] as const;
/** De quanto em quanto (ms) se escolhe quais fontes estão mais perto */
const SCAN_MS = 80;
/** Quantas fontes de cada tipo soam ao mesmo tempo */
const MOST: Record<Emitter, number> = { torch: 3, lava: 2, acid: 2, current: 2, ventColumn: 2, cascade: 2 };
/** O impacto na parede acontece dentro dela: a conta da parede para este tanto (px) antes do ponto */
const SKIN = 16;

const { Clamp: clamp, Between: int } = Phaser.Math;
const RESP = { w: 40, h: 112 };

/** Dá vida ao mapa enquanto a cena roda (pausada, ele se cala aos poucos) */
export class Ambience {
  /** Em combate os sons soltos calam */
  tense = false;
  private air: Air;
  private omenIn = int(...OMEN_MS);
  private scanIn = 0;
  private sources: [Emitter, readonly Area[]][];

  /** `hears`: de onde o jogador escuta; do cenário desenhado: as tochas (`flames`) e as quedas d'água (altura < 0 = coberta) */
  constructor(
    private scene: Phaser.Scene,
    room: string,
    { ground, level }: Pick<Room, 'ground' | 'level'>,
    hears: () => Spot,
    { flames = [], falls = [] }: { flames?: Spot[]; falls?: readonly Area[] } = {},
  ) {
    this.air = airOf(room);
    listen(scene, this.air.place, (at) => {
      const from = hears();
      const near = Math.max(0, 1 - SKIN / (Math.hypot(at.x - from.x, at.y - from.y) || 1));
      return !clearLine(ground, from.x, from.y, from.x + (at.x - from.x) * near, from.y + (at.y - from.y) * near);
    });
    const spot = ({ x, y }: Spot): Area => ({ x, y: y - 20, w: 0, h: 0 });
    this.sources = [
      ['torch', [...level.torches, ...flames].map(spot)],
      ...(['lava', 'acid'] as const).map((kind): [Emitter, Area[]] => [kind, level.hazards.filter((h) => h.kind === kind)]),
      ['current', level.currents],
      ['ventColumn', level.vents.map((v) => ({ x: v.x - RESP.w / 2, y: v.y - RESP.h, ...RESP }))],
      ['cascade', falls],
    ];
    const { UPDATE, SHUTDOWN } = Phaser.Scenes.Events;
    scene.events.on(UPDATE, this.update, this);
    scene.events.once(SHUTDOWN, () => scene.events.off(UPDATE, this.update, this));
  }

  private update(_time: number, delta: number) {
    this.omenIn -= delta;
    this.scanIn -= delta;
    if (this.scanIn > 0) return;
    this.scanIn = SCAN_MS;
    hold('bed', `bed.${this.air.place}`, null, { keep: SCAN_MS * 5, rise: 1.5, fall: 1.2 });
    const { centerX: cx, centerY: cy } = this.scene.cameras.main.worldView;
    for (const [kind, areas] of this.sources) {
      areas
        .flatMap((a, i) => (a.h < 0 ? [] : { key: `${kind}${i}`, x: clamp(cx, a.x, a.x + a.w), y: clamp(cy, a.y, a.y + a.h) }))
        .sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))
        .slice(0, MOST[kind])
        .forEach((s) => hold(s.key, `near.${kind}`, s, { keep: SCAN_MS * 3, rise: 0.4, fall: 0.3 }));
    }
    if (this.omenIn > 0) return;
    this.omenIn = int(...OMEN_MS);
    if (this.tense) return;
    const omen = Phaser.Utils.Array.GetRandom(this.air.omens);
    play(`omen.${omen}`, { x: cx + Phaser.Math.RND.sign() * int(...OMEN_FAR), y: cy - int(-40, 180), afar: true });
  }
}
