import Phaser from 'phaser';
import { weaponAct, WEAPONS, type WeaponId } from '../data/weapons';
import { sfx } from '../systems/Audio';
import type { Fx } from '../systems/Fx';
import { Gore } from '../systems/Gore';
import { GLOW_DEPTH, lightingOf } from '../systems/Lighting';
import { getSetting } from '../systems/Settings';

/**
 * Efeito visual/sonoro de combate, serializável: quem simula (solo ou host) desenha e,
 * no multiplayer, repassa aos clientes, que só desenham.
 */
export type Visual =
  /** Disparo: som da arma + faísca na boca do cano */
  | { k: 'shot'; w: WeaponId; x: number; y: number; dx: number; dy: number; /** cor da faísca (arma com upgrade) */ c?: number; /** sem clarão (chicote) */ nf?: 1 }
  /** `lv`: nível de upgrade da arma (Mk III solta brasas ao longo do tiro) */
  | { k: 'tracer'; w: WeaponId; x1: number; y1: number; x2: number; y2: number; c: number; lv?: number }
  | { k: 'beam'; x1: number; y1: number; x2: number; y2: number; c: number; lv?: number }
  /** Faísca (tiro na parede, lâmina); `snd` toca o som de impacto */
  | { k: 'spark'; x: number; y: number; snd?: boolean }
  | { k: 'boom'; x: number; y: number; r: number; c: number }
  /** Estilhaços de quem morreu */
  | { k: 'burst'; x: number; y: number; c: number }
  /** Jato de sangue (n gotas, cor c) na direção (dx, dy) */
  | { k: 'blood'; x: number; y: number; dx: number; dy: number; n: number; c: number }
  /** Corpo despedaçado: n pedaços */
  | { k: 'gibs'; x: number; y: number; n: number; c: number };

const BEAM_SOUND_MS = 150;
/** Desenho que voa no lugar do traço, nas magias instantâneas do Ato 2 (scripts/art/magicShots.mjs) */
const MAGIC_SHOT: Partial<Record<WeaponId, string>> = { mg: 'needle', shotgun: 'shard', dshotgun: 'hail', rail: 'harpoon' };
const TIDE = 0x7ff0e0;
/** Energia das armas modernas do Ato 1 (versão C) */
const CYAN = 0x5ae8ff;
const CYAN_HI = 0xd8fbff;
/** Brilho do Mk III de cada uma (agulhas em brasa de coral, gelo, maré) */
const MK3_SHOT_COLOR: Record<string, number> = { needle: 0xff8a6a, shard: 0xc8ecff, hail: 0xc8ecff, harpoon: TIDE };

/** Desenha os efeitos de combate na cena. */
export class VisualRenderer {
  private lastBeamSound = 0;

  /** Volume de um som no mundo: cheio perto da câmera, some aos poucos fora da tela */
  private loudness(x: number, y: number) {
    const view = this.scene.cameras.main.worldView;
    const d = Math.hypot(x - view.centerX, (y - view.centerY) * 1.3);
    return Phaser.Math.Clamp(1.15 - d / 700, 0, 1);
  }

  private gore: Gore;

  constructor(
    private scene: Phaser.Scene,
    private fx: Fx,
    ground: Phaser.Tilemaps.TilemapLayer,
  ) {
    this.gore = new Gore(scene, ground);
  }

  render(v: Visual) {
    switch (v.k) {
      case 'shot':
        sfx.weapon(v.w, this.loudness(v.x, v.y));
        if (v.nf) break;
        this.fx.muzzle(v.x, v.y, v.dx, v.dy, v.c ?? WEAPONS[v.w].color);
        lightingOf(this.scene)?.flash(v.x, v.y, 60, 90, v.c ?? WEAPONS[v.w].color);
        break;
      case 'tracer':
        // Magias instantâneas do Ato 2: o desenho voa do cano ao alvo
        if (weaponAct() === 2 && MAGIC_SHOT[v.w]) this.magicShot(MAGIC_SHOT[v.w]!, v.lv ?? 0, v.x1, v.y1, v.x2, v.y2);
        else if (v.w === 'rail') this.rail(v.x1, v.y1, v.x2, v.y2, v.c, v.lv ?? 0);
        else this.streak(v.x1, v.y1, v.x2, v.y2, v.w === 'shotgun' || v.w === 'dshotgun', v.lv ?? 0);
        if (v.lv) this.embers(v.x1, v.y1, v.x2, v.y2, v.lv, v.c);
        break;
      case 'beam':
        this.beam(v.x1, v.y1, v.x2, v.y2, v.c, v.lv ?? 0);
        if (v.lv) this.embers(v.x1, v.y1, v.x2, v.y2, v.lv, v.c);
        lightingOf(this.scene)?.flash(v.x1, v.y1, 50, 60, v.c);
        break;
      case 'spark':
        this.fx.spark(v.x, v.y);
        if (v.snd) sfx.wallHit();
        break;
      case 'boom': {
        const big = v.r >= 60;
        this.fx.explosion(v.x, v.y, v.r, v.c);
        lightingOf(this.scene)?.flash(v.x, v.y, v.r * 2, 350, v.c);
        sfx.explode(big, this.loudness(v.x, v.y));
        if (big) this.scene.cameras.main.shake(90, 0.004);
        break;
      }
      case 'burst':
        this.fx.burst(v.x, v.y, v.c);
        break;
      // Com o sangue desligado (preferência de cada jogador), viram faísca e estilhaços
      case 'blood':
        if (getSetting('blood')) this.gore.spray(v.x, v.y, v.dx, v.dy, v.n, v.c);
        else this.fx.spark(v.x, v.y);
        break;
      case 'gibs':
        if (getSetting('blood')) {
          this.gore.burst(v.x, v.y, v.n, v.c);
          sfx.gib();
        } else this.fx.burst(v.x, v.y, v.c);
        break;
    }
  }

  private emberEmitters = new Map<number, Phaser.GameObjects.Particles.ParticleEmitter>();

  /** Brasas que se soltam ao longo do tiro de arma com upgrade (poucas no Mk II, muitas no Mk III) */
  private embers(x1: number, y1: number, x2: number, y2: number, level: number, color: number) {
    // Magias do Ato 2 soltam pontos turquesa; as armas modernas do Ato 1, faíscas ciano
    void color;
    const tints = weaponAct() === 2 ? [0x7ff0e0, 0x5ad8c8, 0xc8fff4] : [CYAN, CYAN_HI, 0x2a8ad8];
    let emitter = this.emberEmitters.get(tints[0]);
    if (!emitter?.active) {
      emitter = this.scene.add
        .particles(0, 0, 'pixel', {
          emitting: false,
          blendMode: Phaser.BlendModes.ADD,
          tint: tints,
          scale: { start: 0.9, end: 0 },
          lifespan: { min: 250, max: 520 },
          speedX: { min: -20, max: 20 },
          speedY: { min: -50, max: -10 },
          gravityY: 40,
        })
        .setDepth(GLOW_DEPTH);
      this.emberEmitters.set(tints[0], emitter);
    }
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const step = level >= 2 ? 34 : 70;
    for (let d = Phaser.Math.Between(0, step); d < dist; d += step) {
      const t = d / dist;
      emitter.emitParticleAt(x1 + (x2 - x1) * t + Phaser.Math.Between(-2, 2), y1 + (y2 - y1) * t + Phaser.Math.Between(-2, 2));
    }
  }

  /** Camada de brilho (aditiva, acima da escuridão) para os tiros instantâneos */
  private glowLayer() {
    return this.scene.add.graphics().setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
  }

  /**
   * Bala traçante (Metralhadora) ou bago (Escopeta): um risco curto e quente que corre do cano
   * até o ponto de impacto, com halo na cor da arma.
   */
  /** Agulha/lasca/granizo/arpão voando rápido até o ponto atingido (o arpão puxa uma corda de água) */
  private magicShot(key: string, level: number, x1: number, y1: number, x2: number, y2: number) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 1) return;
    const harpoon = key === 'harpoon';
    const tex = `${key}${level ? `-mk${level + 1}` : ''}`;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const shot = this.scene.add.sprite(x1, y1, tex, 0).setRotation(angle).setDepth(8);
    if (this.scene.anims.exists(`${tex}-fly`)) shot.play(`${tex}-fly`);
    const glow = this.scene.add.image(x1, y1, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(level === 2 ? MK3_SHOT_COLOR[key] : TIDE)
      .setScale((harpoon ? 0.35 : 0.2) * (level === 2 ? 1.8 : 1)).setAlpha(level === 2 ? 0.7 : 0.35 + level * 0.1).setDepth(GLOW_DEPTH);
    const rope = harpoon ? this.scene.add.graphics().setDepth(GLOW_DEPTH) : null;
    const speed = harpoon ? 2400 : 1700; // px/s
    this.scene.tweens.add({
      targets: [shot, glow],
      x: x2,
      y: y2,
      duration: (dist / speed) * 1000,
      onUpdate: () => {
        rope?.clear().lineStyle(1.5, TIDE, 0.7).lineBetween(x1, y1, shot.x, shot.y);
      },
      onComplete: () => {
        shot.destroy();
        glow.destroy();
        // Mk III estoura em luz no alvo
        if (level === 2) lightingOf(this.scene)?.flash(x2, y2, harpoon ? 80 : 40, 120);
        if (rope) this.scene.tweens.add({ targets: rope, alpha: 0, duration: 180, onComplete: () => rope.destroy() });
      },
    });
  }

  /**
   * Traçante (pistola, fuzil, escopetas; Linha 3 "Geometria tática"): risco tracejado que corre do cano ao alvo.
   * Mk I cinza-claro; Mk II ciano; Mk III ciano deixando losangos de energia pelo caminho.
   */
  private streak(x1: number, y1: number, x2: number, y2: number, pellet: boolean, level: number) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 1) return;
    const color = level ? CYAN : 0xc8d0d8;
    const g = this.glowLayer();
    const marks = level >= 2 ? this.glowLayer() : null;
    const len = pellet ? 16 : 32;
    const speed = pellet ? 2600 : 3200; // px/s
    const ux = (x2 - x1) / dist;
    const uy = (y2 - y1) / dist;
    const at = (d: number) => [x1 + ux * d, y1 + uy * d] as const;
    const state = { d: 0 };
    let nextMark = Phaser.Math.Between(10, 30);
    this.scene.tweens.add({
      targets: state,
      d: dist + len,
      duration: ((dist + len) / speed) * 1000,
      onUpdate: () => {
        const head = Math.min(dist, state.d);
        const tail = Math.max(0, state.d - len);
        g.clear();
        if (head > tail) {
          const [ax, ay] = at(tail);
          const [bx, by] = at(head);
          g.lineStyle(pellet ? 4 : 5, color, 0.22).lineBetween(ax, ay, bx, by);
          g.lineStyle(pellet ? 1.5 : 2, color, 0.95);
          for (let d = head; d > tail; d -= 8) {
            const [px, py] = at(d);
            const [qx, qy] = at(Math.max(tail, d - 5));
            g.lineBetween(px, py, qx, qy);
          }
          const [hx, hy] = at(Math.max(tail, head - 4));
          g.lineStyle(1, 0xffffff, 1).lineBetween(hx, hy, bx, by);
        }
        // Mk III: losangos de energia onde o tiro passou
        while (marks && nextMark < head) {
          const [mx, my] = at(nextMark);
          const r = pellet ? 2 : 3;
          marks.fillStyle(CYAN_HI, 0.9).fillPoints([
            new Phaser.Math.Vector2(mx + ux * r * 1.4, my + uy * r * 1.4),
            new Phaser.Math.Vector2(mx - uy * r, my + ux * r),
            new Phaser.Math.Vector2(mx - ux * r * 1.4, my - uy * r * 1.4),
            new Phaser.Math.Vector2(mx + uy * r, my - ux * r),
          ], true);
          nextMark += pellet ? 40 : 28;
        }
      },
      onComplete: () => {
        g.destroy();
        if (marks) this.scene.tweens.add({ targets: marks, alpha: 0, duration: 260, onComplete: () => marks.destroy() });
      },
    });
  }

  /**
   * Trilho (Linha 2 "Carga energética"): feixe de núcleo branco com halo ciano que afina e some;
   * Mk II com uma onda de energia em volta, Mk III com duas, mais largas.
   */
  private rail(x1: number, y1: number, x2: number, y2: number, color: number, level: number) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 1) return;
    const g = this.glowLayer();
    const ux = (x2 - x1) / dist;
    const uy = (y2 - y1) / dist;
    const phase = Math.random() * Math.PI * 2;
    const state = { t: 0 };
    const draw = () => {
      const k = 1 - state.t;
      g.clear();
      g.lineStyle((12 + level * 5) * k, color, 0.2 * k).lineBetween(x1, y1, x2, y2);
      g.lineStyle((5 + level * 2) * k, color, 0.6 * k).lineBetween(x1, y1, x2, y2);
      g.lineStyle(Math.max(1, (2 + level * 0.5) * k), 0xffffff, k).lineBetween(x1, y1, x2, y2);
      for (let w = 0; w < level; w++) {
        const amp = (5 + level * 2) * (1 + state.t);
        const pts: Phaser.Math.Vector2[] = [];
        for (let d = 0; d <= dist; d += 4) {
          const o = Math.sin(d / 9 + phase + w * Math.PI) * amp;
          pts.push(new Phaser.Math.Vector2(x1 + ux * d - uy * o, y1 + uy * d + ux * o));
        }
        g.lineStyle(1.5, w ? color : CYAN_HI, 0.9 * k).strokePoints(pts);
      }
    };
    draw();
    this.scene.tweens.add({ targets: state, t: 1, duration: 500, ease: 'Quad.out', onUpdate: draw, onComplete: () => g.destroy() });
    // Clarão ao longo do feixe
    const light = lightingOf(this.scene);
    if (light) for (let d = 0; d <= dist; d += 90) light.flash(x1 + ux * d, y1 + uy * d, 55, 300, color);
  }

  /** Feixe elétrico em zigue-zague com ramificações, redesenhado a cada tique da arma. */
  private beam(x1: number, y1: number, x2: number, y2: number, color: number, level = 0) {
    const g = this.glowLayer();
    const dist = Math.hypot(x2 - x1, y2 - y1);
    // Enguia (Ato 2): jato elétrico d'água no lugar do zigue-zague do Raio
    if (weaponAct() === 2) this.waterJet(g, x1, y1, x2, y2, level);
    else this.lightning(g, x1, y1, x2, y2, color, level);
    this.scene.time.delayedCall(60, () => g.destroy());
    // Luz ao longo do feixe (cada tique renova)
    const len = dist || 1;
    const light = lightingOf(this.scene);
    if (light) for (let d = 0; d <= dist; d += 110) light.flash(x1 + ((x2 - x1) / len) * d, y1 + ((y2 - y1) / len) * d, 50, 90, color);
    // Som contínuo do feixe, sem repetir a cada tique
    const now = this.scene.time.now;
    if (now - this.lastBeamSound >= BEAM_SOUND_MS) {
      sfx.weapon('lightning');
      this.lastBeamSound = now;
    }
  }

  /**
   * Feixe da Enguia (versão V3 "Jato elétrico d'água", escolha do usuário entre 3): água em espiral dupla que
   * abre a partir da mão, o raio correndo dentro e bolhas soltas; Mk II mais grosso e claro, com anel de impacto;
   * Mk III com a espiral violeta e descargas saltando.
   */
  private waterJet(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, level: number) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const len = dist || 1;
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    const nx = -uy;
    const ny = ux;
    const t = this.scene.time.now / 1000;
    const amp = 4 + level * 1.5;
    const a: Phaser.Math.Vector2[] = [];
    const b: Phaser.Math.Vector2[] = [];
    for (let d = 0; d <= dist; d += 2) {
      const k = Math.min(1, (d / len) * 4) * amp;
      const s = Math.sin(d * 0.2 - t * 20) * k;
      a.push(new Phaser.Math.Vector2(x1 + ux * d + nx * s, y1 + uy * d + ny * s));
      b.push(new Phaser.Math.Vector2(x1 + ux * d - nx * s, y1 + uy * d - ny * s));
    }
    if (a.length < 2) return;
    g.lineStyle(6 + level * 2, 0x2ab0a0, 0.3).strokePoints(a).strokePoints(b);
    g.lineStyle(2, level ? 0xc8fff4 : 0x7ff0e0, 1).strokePoints(a);
    g.lineStyle(2, level === 2 ? 0xb890ff : 0x5ad8c8, 1).strokePoints(b);
    // Raio correndo dentro do jato
    const core: Phaser.Math.Vector2[] = [];
    for (let d = 0; d < dist; d += 8) {
      const j = d === 0 ? 0 : Phaser.Math.FloatBetween(-2.5 - level, 2.5 + level);
      core.push(new Phaser.Math.Vector2(x1 + ux * d + nx * j, y1 + uy * d + ny * j));
    }
    core.push(new Phaser.Math.Vector2(x2, y2));
    g.lineStyle(1, 0xffffff, 1).strokePoints(core);
    // Bolhas soltas em volta
    g.lineStyle(1, 0xc8fff4, 0.8);
    for (let i = 0; i < 3 + level * 2; i++) {
      const d = Math.random() * dist;
      const o = Phaser.Math.FloatBetween(-amp - 6, amp + 6);
      g.strokeCircle(x1 + ux * d + nx * o, y1 + uy * d + ny * o, Phaser.Math.FloatBetween(1, 2.5));
    }
    // Anel de impacto no alvo (Mk II e III) e descargas violeta (Mk III)
    if (level) g.lineStyle(1, 0xffffff, 0.7).strokeCircle(x2, y2, 6 + ((t * 40) % 8));
    if (level === 2)
      for (let i = 0; i < 2; i++) {
        const d = Phaser.Math.FloatBetween(Math.min(20, dist), dist);
        const px = x1 + ux * d;
        const py = y1 + uy * d;
        const up = Phaser.Math.FloatBetween(8, 14);
        g.lineStyle(1, 0xb890ff, 1).strokePoints([
          new Phaser.Math.Vector2(px, py),
          new Phaser.Math.Vector2(px + Phaser.Math.FloatBetween(-5, 5), py - up),
          new Phaser.Math.Vector2(px + Phaser.Math.FloatBetween(-8, 8), py - up - 6),
        ]);
      }
  }

  /**
   * Feixe do Projetor de arco (Linha 2 "Carga energética"): fios de energia ondulando e tremendo em volta de um halo;
   * Mk I com 2 fios, Mk II 3 e mais largos, Mk III 4 com halo mais forte.
   */
  private lightning(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, color: number, level: number) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const len = dist || 1;
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    const t = this.scene.time.now / 1000;
    g.lineStyle(8 + level * 4, color, 0.15 + level * 0.07).lineBetween(x1, y1, x2, y2);
    for (let k = 0; k < 2 + level; k++) {
      const amp = 3 + k * 2.4;
      const pts: Phaser.Math.Vector2[] = [];
      for (let d = 0; d <= dist; d += 5) {
        const ramp = Math.min(1, d / 24); // sai fino do cano
        const o = (Math.sin(d * 0.22 + t * 30 + k * 1.7) * amp + Phaser.Math.FloatBetween(-1.2, 1.2)) * ramp;
        pts.push(new Phaser.Math.Vector2(x1 + ux * d - uy * o, y1 + uy * d + ux * o));
      }
      pts.push(new Phaser.Math.Vector2(x2, y2));
      g.lineStyle(k ? 1.5 : 2, k ? color : CYAN_HI, k ? 0.85 : 1).strokePoints(pts);
    }
  }
}
