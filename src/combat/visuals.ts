import Phaser from 'phaser';
import type { Heat } from '../art/heat';
import { weaponAct, type WeaponId } from '../data/weapons';
import { duckMusic, hold, play } from '../systems/Audio';
import { explode } from '../systems/Blasts';
import { Decals } from '../systems/Decals';
import { heatColor, type Fx } from '../systems/Fx';
import { Gore } from '../systems/Gore';
import { lightingOf, SHOT_DEPTH } from '../systems/Lighting';
import { getSetting } from '../systems/Settings';
import type { Matter } from './types';

const { FloatBetween: between, Between: int } = Phaser.Math;

/**
 * Efeito visual/sonoro de combate, serializável: quem simula (solo ou host) desenha e,
 * no multiplayer, repassa aos clientes, que só desenham.
 */
export type Visual =
  /** Disparo: som da arma + clarão na boca do cano */
  | { k: 'shot'; w: WeaponId; x: number; y: number; dx: number; dy: number; /** nível de upgrade */ lv?: number; /** sem clarão (chicote) */ nf?: 1 }
  /** `lv`: nível de upgrade da arma; `hit`: bateu em algo duro, disto (faísca e som quando chega); `m`: tiro de monstro (nunca é magia) */
  | { k: 'tracer'; w: WeaponId; x1: number; y1: number; x2: number; y2: number; lv?: number; hit?: Matter; m?: 1 }
  | { k: 'beam'; x1: number; y1: number; x2: number; y2: number; lv?: number }
  /** Faísca (tiro na parede, lâmina); `dx, dy` = rumo do tiro; `h` = cor; `snd` = onde bateu, para o som */
  | { k: 'spark'; x: number; y: number; dx?: number; dy?: number; h?: Heat; snd?: Matter }
  | { k: 'boom'; x: number; y: number; r: number; h: Heat }
  /** Estilhaços de quem morreu */
  | { k: 'burst'; x: number; y: number; c: number }
  /** Golpe em quem sangra: jato (n gotas, cor c) na direção (dx, dy) e o som do que ele é feito (`m`; sem: carne) */
  | { k: 'blood'; x: number; y: number; dx: number; dy: number; n: number; c: number; m?: Matter }
  /** Corpo despedaçado: n pedaços */
  | { k: 'gibs'; x: number; y: number; n: number; c: number }
  /** Armadura ou sino que estoura: n estilhaços */
  | { k: 'shards'; x: number; y: number; n: number; of: 'aco' | 'bronze' }
  /** Tiro de monstro desfeito na borda do lugar seguro */
  | { k: 'ward'; x: number; y: number };

/** Feixes ao mesmo tempo (cada um com o seu som) são o mesmo se a boca do cano andou menos que isto (px) */
const SAME_BEAM = 120;
/** Clarão de cada arma do Ato 1 */
const MUZZLE: Record<WeaponId, 'bullet' | 'shell' | 'launch' | 'arc'> = {
  pistol: 'bullet', mg: 'bullet', saw: 'bullet', shotgun: 'shell', dshotgun: 'shell', grenade: 'launch', rocket: 'launch', plasma: 'launch', rail: 'launch',
  disintegrator: 'launch', lightning: 'arc',
};
/** Armas de energia desde o Mk I; as de pólvora passam para o ciano com o upgrade */
const ENERGY: WeaponId[] = ['plasma', 'rail', 'disintegrator', 'lightning'];
/** Armas que ejetam cápsula: quando ela bate no chão (s depois do tiro; a da escopeta sai na bomba) */
const CASINGS: Partial<Record<WeaponId, [sound: string, delay: number]>> = {
  pistol: ['case.brass', 0.42], mg: ['case.brass', 0.42], shotgun: ['case.shell', 0.6], dshotgun: ['case.shell', 0.7],
};
/** Cor de cada magia do Ato 2, por nível */
const MAGIC_HEAT: Partial<Record<WeaponId, [Heat, Heat, Heat]>> = {
  mg: ['tide', 'tide', 'coral'],
  grenade: ['tide', 'tide', 'acid'],
  rocket: ['hex', 'hex', 'hex'],
  plasma: ['tide', 'tide', 'gold'],
  lightning: ['tide', 'tide', 'hex'],
};
/** Desenho que voa no lugar do traço, nas magias instantâneas do Ato 2 (scripts/art/tideShots.mjs) */
const MAGIC_SHOT: Partial<Record<WeaponId, string>> = { mg: 'needle', shotgun: 'shard', dshotgun: 'hail', rail: 'harpoon' };
/** Cor dos efeitos de uma arma do Ato 1 no nível `lv` */
const gunHeat = (w: WeaponId, lv = 0): Heat => (ENERGY.includes(w) || lv ? 'arc' : 'fire');
const magicHeat = (w: WeaponId, lv = 0): Heat => MAGIC_HEAT[w]?.[lv] ?? 'tide';
/** Tamanho do som de uma explosão pelo raio */
const blastSize = (r: number) => (r < 50 ? 0 : r < 130 ? 1 : 2);

/** Ponto a `d` px do começo de uma reta e `off` px para o lado */
function ray(x1: number, y1: number, x2: number, y2: number) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const [ux, uy] = dist ? [(x2 - x1) / dist, (y2 - y1) / dist] : [1, 0];
  const at = (d: number, off = 0): [number, number] => [x1 + ux * d - uy * off, y1 + uy * d + ux * off];
  return { dist, ux, uy, at };
}

/** Desenha os efeitos de combate na cena. */
export class VisualRenderer {
  private beams: { x: number; y: number; at: number }[] = [];
  private lastBeamFlash = 0;
  private gore: Gore;
  private decals: Decals;

  constructor(
    private scene: Phaser.Scene,
    private fx: Fx,
    ground: Phaser.Tilemaps.TilemapLayer,
  ) {
    this.decals = new Decals(scene);
    this.gore = new Gore(scene, ground, fx, this.decals);
  }

  private flash(x: number, y: number, r: number, life: number, heat: Heat) {
    lightingOf(this.scene)?.flash(x, y, r, life, heatColor(heat));
  }

  /** `tip`: a boca do cano de quem atirou, para o clarão ir junto com ela */
  render(v: Visual, tip?: () => { x: number; y: number }) {
    switch (v.k) {
      case 'shot':
        this.shot(v, tip);
        break;
      case 'tracer': {
        const lv = v.lv ?? 0;
        // Magias instantâneas do Ato 2: o desenho voa do cano ao alvo
        const magic = weaponAct() === 2 && !v.m ? MAGIC_SHOT[v.w] : undefined;
        if (magic) this.magicShot(magic, magicHeat(v.w, lv), lv, v.x1, v.y1, v.x2, v.y2, v.hit);
        else if (v.w === 'rail') this.rail(v.x1, v.y1, v.x2, v.y2, lv);
        else this.streak(v.x1, v.y1, v.x2, v.y2, v.w === 'shotgun' || v.w === 'dshotgun', lv, v.hit);
        break;
      }
      case 'beam':
        this.beam(v.x1, v.y1, v.x2, v.y2, v.lv ?? 0);
        break;
      case 'spark':
        this.fx.spark(v.x, v.y, v.h, v.dx, v.dy);
        if (v.snd) play(`hit.${v.snd}`, v);
        break;
      case 'boom': {
        const size = blastSize(v.r);
        explode(this.fx, this.decals, v.x, v.y, v.r, v.h);
        if (v.h !== 'steel') this.flash(v.x, v.y, v.r * 2, 350, v.h);
        play(`blast.${v.h === 'laser' ? 'arc' : v.h}.${size}`, v);
        if (size === 2) duckMusic(0.35, 0.6);
        if (size) this.scene.cameras.main.shake(90, 0.004);
        break;
      }
      case 'burst':
        this.fx.burst(v.x, v.y, v.c);
        play('shatter', v);
        break;
      case 'ward':
        this.fx.ward(v.x, v.y);
        play('ward', v);
        break;
      // Com o sangue desligado (preferência de cada jogador), viram faísca e estilhaços
      case 'blood':
        play(`hit.${v.m ?? 'flesh'}`, v, { vol: Math.min(1, 0.5 + v.n / 24) });
        if (getSetting('blood')) this.gore.spray(v.x, v.y, v.dx, v.dy, v.n, v.c);
        else this.fx.spark(v.x, v.y);
        break;
      case 'gibs':
        play('gibs', v, { vol: v.n > 10 ? 1 : 0.75 });
        if (getSetting('blood')) this.gore.burst(v.x, v.y, v.n, v.c);
        else this.fx.burst(v.x, v.y, v.c);
        break;
      case 'shards':
        play('collapse', v);
        play(v.of === 'aco' ? 'hit.shield' : 'hit.bronze', v, { vol: 1.6, pitch: 0.7 });
        this.gore.shatter(v.x, v.y, v.n, v.of);
        break;
    }
  }

  /** Som, clarão na boca do cano e cápsula */
  private shot(v: Extract<Visual, { k: 'shot' }>, tip?: () => { x: number; y: number }) {
    const lv = v.lv ?? 0;
    const tide = weaponAct() === 2 && !!tip;
    play(`${tide ? 'magic' : 'gun'}.${v.w}.${lv}`, v);
    if (v.nf) return;
    const heat = tide ? magicHeat(v.w, lv) : gunHeat(v.w, lv);
    const angle = Math.atan2(v.dy, v.dx);
    this.fx.play(`${tide ? 'splash' : MUZZLE[v.w]}-${heat}`, v.x, v.y, { angle, depth: SHOT_DEPTH + 0.2, follow: tip });
    this.fx.sparks(v.x, v.y, heat, 3, { angle, spread: 0.55, speed: [110, 300], life: [70, 180], gravity: 160 });
    const casing = tide ? undefined : CASINGS[v.w];
    if (casing) {
      this.fx.casing(v.x - v.dx * 22, v.y - v.dy * 22 - 2, v.dx);
      play(casing[0], v, { delay: casing[1] + between(0, 0.12) });
    }
    this.flash(v.x, v.y, 60, 90, heat);
  }

  /** Agulha/lasca/granizo/arpão voando rápido até o ponto atingido (o arpão puxa uma corrente de água) */
  private magicShot(key: string, heat: Heat, level: number, x1: number, y1: number, x2: number, y2: number, hit?: Matter) {
    const { dist, ux, uy, at } = ray(x1, y1, x2, y2);
    if (dist < 1) return;
    const { fx } = this;
    const harpoon = key === 'harpoon';
    let head = 0;
    let dripAt = int(10, 30);
    if (harpoon) {
      // Corrente: elos de luz que ficam um instante e se soltam
      const life = (dist / 2400) * 1000 + 260;
      fx.pixels.paint('glow', life, (pen, _k, ms) => {
        const loose = Math.max(0, ms - (life - 260)) / 260;
        for (let d = 0; d < head; d++) {
          const link = d % 7;
          const off = Math.sin(d * 0.09 + ms * 0.02) * loose * 5;
          const [x, y] = at(d, off);
          if (link < 4) pen.dot(x, y, (0.72 - loose * 0.6) * (link === 1 ? 1.25 : 1), 'tide');
          else if (link === 5) {
            for (const s of [-1, 1]) pen.dot(...at(d, off + s), 0.4 - loose * 0.36, 'tide');
          }
        }
      });
    }
    fx.fly(
      `${key}${level ? `-mk${level + 1}` : ''}`,
      x1, y1, x2, y2,
      harpoon ? 2400 : 1700, // px/s
      () => {
        head = dist;
        fx.spark(x2, y2, heat, ux, uy);
        if (hit) play(`hit.${hit === 'stone' && key !== 'needle' ? (harpoon ? 'metal' : 'shell') : hit}`, { x: x2, y: y2 });
        for (let i = 0; i < 2 + level * 2; i++) fx.pixels.mote({ kind: 'bubble', heat, x: x2, y: y2, vx: between(-50, 50) - ux * 40, vy: between(-60, 20) - uy * 40, drag: 3, gravity: -60, size: between(1, 2), life: between(260, 620) });
        if (harpoon) fx.play('bighit-tide', x2, y2, { depth: SHOT_DEPTH + 0.3 });
        if (level === 2) this.flash(x2, y2, harpoon ? 80 : 40, 120, heat);
      },
      (x, y) => {
        head = Math.hypot(x - x1, y - y1);
        while (dripAt < head) {
          const [px, py] = at(dripAt, between(-2, 2));
          fx.pixels.mote({ kind: 'mote', heat, force: 0.7, x: px, y: py, vx: ux * 30, vy: uy * 30 + between(-10, 24), life: between(140, 340) });
          dripAt += int(16, 34) - level * 5;
        }
      },
    );
  }

  /**
   * Traçante (pistola, fuzil, escopetas; Linha 3 "Geometria tática"): risco tracejado que corre do cano ao alvo.
   * Mk I cinza-claro; Mk II ciano; Mk III ciano deixando losangos de energia pelo caminho.
   */
  private streak(x1: number, y1: number, x2: number, y2: number, pellet: boolean, level: number, hit?: Matter) {
    const { dist, ux, uy, at } = ray(x1, y1, x2, y2);
    const land = () => {
      this.fx.spark(x2, y2, level ? 'arc' : 'fire', ux, uy);
      // Uma bala em cada cinco ricocheteia na pedra
      play(`hit.${hit === 'stone' && !pellet && Math.random() < 0.2 ? 'ricochet' : hit}`, { x: x2, y: y2 });
    };
    if (dist < 1) return void (hit && land());
    const { pixels } = this.fx;
    const heat: Heat = level ? 'arc' : 'steel';
    const len = pellet ? 18 : 36;
    const speed = pellet ? 2600 : 3200; // px/s
    const fly = ((dist + len) / speed) * 1000;
    let nextMark = int(10, 30);
    let landed = !hit;
    pixels.paint('glow', fly + 90, (pen, _k, ms) => {
      const front = (ms / fly) * (dist + len);
      const head = Math.min(dist, front);
      if (!landed && front >= dist) {
        landed = true;
        land();
      }
      const tail = Math.max(0, front - len);
      // Ar quente que o tiro deixou para trás
      for (let d = Math.max(0, tail - 90); d < tail && d < dist; d += 1) if ((d | 0) % 5 < 2) pen.dot(...at(d), 0.24 * (1 - (tail - d) / 90), heat);
      for (let d = tail; d < head; d += 1) {
        const back = head - d;
        if ((back | 0) % 8 > 4 && back > 5) continue; // tracejado
        const v = back < 5 ? 1 : 0.74 - (back / len) * 0.34;
        pen.dot(...at(d), v, heat);
        if (!pellet && back < 14) for (const s of [-1, 1]) pen.dot(...at(d, s), v * 0.34, heat);
      }
      // Mk III: losangos de energia onde o tiro passou
      while (level >= 2 && nextMark < head) {
        const [mx, my] = at(nextMark);
        const r = pellet ? 2 : 3;
        pixels.paint('glow', 260, (p, k) => {
          const e = Math.round(r * (1 - k * 0.6));
          for (let i = -e; i <= e; i++) for (const s of [-1, 1]) p.dot(mx + i, my + s * (e - Math.abs(i)), 0.85 - k * 0.6, 'arc');
        });
        nextMark += pellet ? 40 : 28;
      }
    });
    if (level) this.fx.motesAlong(x1, y1, x2, y2, level >= 2 ? 40 : 80, 'arc', 0.7);
  }

  /**
   * Trilho (Linha 2 "Carga energética"): feixe de miolo branco que afina e se desfaz em grãos;
   * Mk II com uma onda de energia em volta, Mk III com duas, mais largas.
   */
  private rail(x1: number, y1: number, x2: number, y2: number, level: number) {
    const { dist, ux, uy, at } = ray(x1, y1, x2, y2);
    if (dist < 1) return;
    const { fx } = this;
    const phase = Math.random() * Math.PI * 2;
    const wide = 4.4 + level * 1.6;
    fx.pixels.paint('glow', 520, (pen, k) => {
      const open = 1 - k;
      // Buracos que crescem até o feixe sumir
      const eaten = (d: number) => Math.max(0, k * 1.5 - 0.35) * (0.55 + 0.45 * Math.sin(d * 0.21 + phase) + 0.5 * Math.sin(d * 0.067 - phase * 2));
      const r = Math.max(1, wide * open ** 0.8);
      pen.band(x1, y1, x2, y2, r, (d, off) => (1.25 - (Math.abs(off) / r) * 1.05) * (1 - k * 0.5) - eaten(d), 'arc');
      for (let w = 0; w < level; w++) {
        const amp = (6 + level * 2) * (1 + k * 1.2);
        let last: [number, number] | null = null;
        for (let d = 0; d <= dist; d += 2) {
          const p = at(d, Math.sin(d / 9 + phase + w * Math.PI) * amp);
          if (last && eaten(d) < 0.5) pen.line(...last, ...p, (w ? 0.5 : 0.78) * open, 'arc');
          last = p;
        }
      }
    });
    fx.motesAlong(x1, y1, x2, y2, 26 - level * 6, 'arc', 0.85);
    fx.play('bighit-arc', x2, y2, { depth: SHOT_DEPTH + 0.3 });
    fx.sparks(x2, y2, 'arc', 12, { angle: Math.atan2(-uy, -ux), spread: 1.2, speed: [120, 380] });
    // Clarão ao longo do feixe
    for (let d = 0; d <= dist; d += 90) this.flash(...at(d), 55, 300, 'arc');
  }

  /** Feixe contínuo, redesenhado a cada tique da arma */
  private beam(x1: number, y1: number, x2: number, y2: number, level = 0) {
    const { dist, ux, uy, at } = ray(x1, y1, x2, y2);
    const now = this.scene.time.now;
    // Enguia (Ato 2): jato elétrico d'água no lugar dos fios do Raio
    const tide = weaponAct() === 2;
    const heat: Heat = tide ? magicHeat('lightning', level) : 'arc';
    if (dist >= 1) {
      if (tide) this.waterJet(x1, y1, x2, y2, level);
      else this.lightning(x1, y1, x2, y2, level);
    }
    if (now - this.lastBeamFlash > 90 || now < this.lastBeamFlash) {
      this.lastBeamFlash = now;
      this.fx.play(tide ? `splash-${heat}` : 'arc-arc', x1, y1, { angle: Math.atan2(uy, ux), depth: SHOT_DEPTH + 0.2 });
      this.fx.play(`hit-${heat}`, x2, y2, { depth: SHOT_DEPTH + 0.2 });
      this.fx.sparks(x2, y2, heat, 3 + level, { angle: Math.atan2(-uy, -ux), spread: 1.3, speed: [80, 260] });
    }
    this.flash(x1, y1, 50, 60, heat);
    // Luz ao longo do feixe (cada tique renova)
    for (let d = 0; d <= dist; d += 110) this.flash(...at(d), 50, 90, heat);
    const voice = tide ? 'eel' : 'arc';
    hold(`beam${this.beamAt(x1, y1, now)}`, `${voice}.loop.${level}`, { x: x1, y: y1 }, { keep: 260, start: `${voice}.start.${level}`, end: `${voice}.end` });
  }

  /** Número do feixe que sai deste ponto: o de há pouco, se estava por perto, ou um novo */
  private beamAt(x: number, y: number, now: number) {
    this.beams = this.beams.map((b) => (Math.abs(now - b.at) > 400 ? { x: Infinity, y: 0, at: now - 9999 } : b));
    let i = this.beams.findIndex((b) => Math.hypot(b.x - x, b.y - y) < SAME_BEAM);
    if (i < 0) i = this.beams.findIndex((b) => b.x === Infinity);
    if (i < 0) i = this.beams.length;
    this.beams[i] = { x, y, at: now };
    return i;
  }

  /**
   * Feixe da Enguia (versão V3 "Jato elétrico d'água", escolha do usuário entre 3): água em espiral dupla que
   * abre a partir da mão, o raio correndo dentro e bolhas soltas; Mk II mais grosso e claro;
   * Mk III com a espiral violeta e descargas saltando.
   */
  private waterJet(x1: number, y1: number, x2: number, y2: number, level: number) {
    const { dist, at } = ray(x1, y1, x2, y2);
    const { pixels } = this.fx;
    const amp = 4.5 + level * 1.6;
    pixels.paint('glow', 62, (pen) => {
      const t = this.scene.time.now / 1000;
      const strand = (d: number, side: number) => Math.sin(d * 0.2 - t * 20) * Math.min(1, (d / dist) * 4) * amp * side;
      pen.band(x1, y1, x2, y2, amp + 3, (d, off) => {
        // Água em veios que correm: cheia na borda, rala no meio, com a borda ondulando
        const edge = Math.min(1, (d / dist) * 4) * amp + 1.5 + Math.sin(d * 0.16 - t * 34 + (off > 0 ? 2 : 0)) * 0.9;
        const q = Math.abs(off) / edge;
        if (q > 1) return 0;
        const vein = Math.sin(d * 0.11 - t * 46 + off * 0.9) + 0.6 * Math.sin(d * 0.27 - t * 70 - off * 1.4);
        return q > 0.82 ? 0.42 : vein > 0.75 ? 0.3 : vein > -0.2 ? 0.15 + 0.03 * level : 0;
      }, 'tide');
      for (const side of [-1, 1]) {
        const heat: Heat = level === 2 && side > 0 ? 'hex' : 'tide';
        let last = at(0);
        for (let d = 2; d <= dist; d += 2) {
          const p = at(d, strand(d, side));
          pen.line(...last, ...p, side > 0 ? 0.6 : 0.78, heat);
          if (level) pen.line(last[0], last[1] + 1, p[0], p[1] + 1, 0.42, heat);
          last = p;
        }
      }
      // Raio correndo dentro do jato
      let last = at(0);
      for (let d = 6; d < dist; d += 6) {
        const p = at(d, between(-2 - level, 2 + level));
        pen.line(...last, ...p, 1, 'tide');
        last = p;
      }
      pen.line(...last, x2, y2, 1, 'tide');
    });
    for (let i = 0; i < 1 + level; i++) {
      const [x, y] = at(Math.random() * dist, between(-amp - 5, amp + 5));
      pixels.mote({ kind: 'bubble', heat: 'tide', x, y, vx: between(-10, 10), vy: between(-50, -14), size: between(1, 2.4), life: between(240, 560) });
    }
    if (level === 2) this.forks(at, dist, 'hex', 2);
  }

  /**
   * Feixe do Projetor de arco (Linha 2 "Carga energética"): fios de energia ondulando e tremendo em volta de um halo;
   * Mk I com 2 fios, Mk II 3 e mais largos, Mk III 4 com halo mais forte.
   */
  private lightning(x1: number, y1: number, x2: number, y2: number, level: number) {
    const { dist, at } = ray(x1, y1, x2, y2);
    const halo = 5 + level * 2;
    this.fx.pixels.paint('glow', 62, (pen) => {
      const t = this.scene.time.now / 1000;
      pen.band(x1, y1, x2, y2, halo, (d, off) => (1 - Math.abs(off) / halo) * (0.24 + level * 0.05) + 0.05 * Math.sin(d * 0.3 + t * 40), 'arc');
      for (let k = 0; k < 2 + level; k++) {
        const amp = 3 + k * 2.4;
        let last = at(0);
        for (let d = 4; d < dist + 4; d += 4) {
          const ramp = Math.min(1, d / 24, Math.max(0, (dist - d) / 24)); // sai fino do cano e fecha no alvo
          const p = at(Math.min(d, dist), (Math.sin(d * 0.22 + t * 30 + k * 1.7) * amp + between(-1.6, 1.6)) * ramp);
          pen.line(...last, ...p, k ? 0.62 - k * 0.06 : 1, 'arc');
          if (!k) pen.line(last[0], last[1] + 1, p[0], p[1] + 1, 0.55, 'arc');
          last = p;
        }
      }
    });
    this.forks(at, dist, 'arc', 1 + level);
    if (level) this.fx.motesAlong(x1, y1, x2, y2, 200 - level * 50, 'arc', 0.7);
  }

  /** Descargas curtas que saltam para os lados do feixe */
  private forks(at: (d: number, off?: number) => [number, number], dist: number, heat: Heat, count: number) {
    for (let i = 0; i < count; i++) {
      let d = between(Math.min(20, dist), dist);
      let off = 0;
      const side = Math.random() < 0.5 ? -1 : 1;
      const points = [at(d)];
      for (let n = int(3, 5); n > 0; n--) {
        d += between(2, 7);
        off += side * between(2, 5);
        points.push(at(d, off + between(-2, 2)));
      }
      this.fx.pixels.paint('glow', 70, (pen, k) => pen.path(points, 0.8 - k * 0.35, heat));
    }
  }
}
