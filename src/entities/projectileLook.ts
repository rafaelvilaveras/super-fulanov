import Phaser from 'phaser';
import { GLOW_DEPTH, LIGHT_DEPTH, lightingOf } from '../systems/Lighting';

/** Rastro de cada projétil (partículas que ficam para trás) */
type Trail = 'smoke' | 'fuse' | 'streak' | 'sparkle' | 'drip' | 'dust' | 'ember' | 'ink';

interface Style {
  /** Brilho aditivo por cima da escuridão: raio e opacidade */
  glow?: [number, number];
  /** Cor fixa do brilho/rastro (senão vem da cor da arma) */
  color?: number;
  /** Buraco na escuridão em volta do projétil */
  light?: number;
  trail?: Trail;
  /** Fica de pé (onda de choque): não gira com o tiro, só espelha */
  upright?: boolean;
}

/** Visual de cada textura de projétil (versão B: sólido + brilho e rastro) */
const STYLES: Record<string, Style> = {
  bolt: { glow: [22, 0.35], light: 40, trail: 'streak' },
  plasma: { glow: [24, 0.4], light: 40, trail: 'streak' },
  glob: { glow: [40, 0.4], light: 60, trail: 'sparkle' },
  rocket: { glow: [16, 0.35], color: 0xff8a2e, light: 35, trail: 'smoke' },
  grenade: { trail: 'fuse' },
  acid: { glow: [14, 0.25], light: 25, trail: 'drip' },
  shock: { glow: [36, 0.35], light: 60, trail: 'ember', upright: true },
  rock: { trail: 'dust' },
  spine: { trail: 'dust' },
  shriek: { glow: [26, 0.3], color: 0xe8fffa, light: 30 },
  wave: { glow: [36, 0.35], color: 0x7ff0e0, light: 60, trail: 'sparkle', upright: true },
  geyser: { glow: [30, 0.35], color: 0x7ff0e0, light: 50, trail: 'sparkle' },
  // Armas modernas do Ato 1 (versão C): granada tática, foguete guiado, dardo de plasma, núcleo do Desintegrador
  tgrenade: { glow: [10, 0.2], color: 0x5ae8ff, light: 15, trail: 'fuse' },
  trocket: { glow: [16, 0.35], color: 0xff8a2e, light: 35, trail: 'smoke' },
  tplasma: { glow: [24, 0.4], color: 0x5ae8ff, light: 40, trail: 'streak' },
  tglob: { glow: [40, 0.45], color: 0x5ae8ff, light: 60, trail: 'sparkle' },
  // Magias do Ato 2
  bubble: { glow: [14, 0.25], color: 0x7ff0e0, light: 25, trail: 'sparkle' },
  ink: { glow: [18, 0.3], color: 0x9a7ae0, light: 30, trail: 'ink' },
  orb: { glow: [24, 0.4], light: 40, trail: 'streak' },
  vortex: { glow: [40, 0.45], color: 0x7ff0e0, light: 60, trail: 'sparkle' },
};
/** Projéteis das magias: o upgrade puxa para o turquesa (e não para a brasa) */
const MAGIC_PROJECTILES = ['bubble', 'ink', 'orb', 'vortex'];
/** Cor do brilho do Mk III de cada magia (cada um tem desenho e cor próprios: olho verde, lula violeta, sol dourado) */
const MK3_COLOR: Record<string, number> = { bubble: 0x8aff6a, ink: 0xb890ff, orb: 0xfff0a0, vortex: 0x7ff0e0 };
const TIDE = 0x7ff0e0;
/** Cor dos projéteis com upgrade (estilo Brasa; monstros) */
const EMBER = 0xff7a28;
/** Projéteis das armas modernas: o upgrade puxa para o ciano (o Mk II do foguete ainda queima laranja-claro) */
const TECH = ['tgrenade', 'trocket', 'tplasma', 'tglob'];
const CYAN = 0x5ae8ff;
const techColor = (base: string, level: number) => (base === 'trocket' && level === 1 ? 0xffb050 : CYAN);
/** Intervalo entre partículas do rastro (ms) */
const TRAIL_MS = 28;
/** Raio da textura 'glow' */
const GLOW_TEX_R = 64;

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;
const emittersByScene = new WeakMap<Phaser.Scene, Map<string, Emitter>>();

/** Emissor de rastro compartilhado pela cena (um por tipo e cor) */
function emitter(scene: Phaser.Scene, trail: Trail, color: number): Emitter {
  let map = emittersByScene.get(scene);
  if (!map) {
    emittersByScene.set(scene, (map = new Map()));
    // A cena é reaproveitada (troca de fase/partida): os emissores morrem com ela, o cache também
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => emittersByScene.delete(scene));
  }
  const name = `${trail}-${color}`;
  let e = map.get(name);
  if (e) return e;
  const add = { blendMode: Phaser.BlendModes.ADD };
  const configs: Record<Trail, Phaser.Types.GameObjects.Particles.ParticleEmitterConfig> = {
    smoke: { tint: 0x5a5450, alpha: { start: 0.5, end: 0 }, scale: { start: 1.2, end: 3.5 }, lifespan: 650, speedX: { min: -10, max: 10 }, speedY: { min: -22, max: -6 } },
    fuse: { ...add, tint: [0xffcd75, 0xff8a2e], scale: { start: 0.6, end: 0 }, lifespan: 250, speed: { min: 30, max: 70 }, angle: { min: 200, max: 340 }, gravityY: 300 },
    streak: { ...add, tint: color, alpha: { start: 0.8, end: 0 }, scale: { start: 0.8, end: 0 }, lifespan: 200, speed: { min: 0, max: 10 } },
    sparkle: { ...add, tint: color, scale: { start: 0.7, end: 0 }, lifespan: 400, speed: { min: 5, max: 20 } },
    drip: { tint: 0x6aa82a, scale: { start: 0.6, end: 0.3 }, lifespan: 400, gravityY: 500 },
    dust: { tint: 0x7a6a5e, alpha: { start: 0.7, end: 0 }, scale: { start: 0.6, end: 1 }, lifespan: 500, speed: { min: 4, max: 12 }, gravityY: 60 },
    ember: { ...add, tint: [0xff8a2e, 0xffcd75], scale: { start: 0.7, end: 0 }, lifespan: 320, speedX: { min: -15, max: 15 }, speedY: { min: -60, max: -20 } },
    ink: { tint: [0x2a1e3e, 0x3a2a5a], alpha: { start: 0.7, end: 0 }, scale: { start: 1, end: 2.8 }, lifespan: 500, speedX: { min: -8, max: 8 }, speedY: { min: -8, max: 8 } },
  };
  e = scene.add.particles(0, 0, 'pixel', { emitting: false, ...configs[trail] });
  // Rastros que brilham ficam acima da escuridão; fumaça, gotas e poeira ficam no mundo
  e.setDepth(configs[trail].blendMode === Phaser.BlendModes.ADD ? GLOW_DEPTH : 9);
  map.set(name, e);
  return e;
}

/**
 * Animação, brilho, luz e rastro de um projétil (Missile no host/solo, fantasma no cliente).
 * Chamar `start` ao disparar, `update` a cada quadro e `stop` quando some.
 */
export class ProjectileLook {
  private glow?: Phaser.GameObjects.Image;
  private key = '';
  private color = 0xffffff;
  private style: Style = {};
  private trailIn = 0;
  private lit = false;
  private level = 0;
  /** Projétil de magia (Ato 2): o Mk III solta pontos turquesa no lugar de brasas */
  private magic = false;
  /** Arma moderna (Ato 1): upgrades em ciano */
  private tech = false;

  constructor(private sprite: Phaser.GameObjects.Sprite) {}

  start(key: string, color: number) {
    const s = this.sprite;
    if (key !== this.key) {
      this.key = key;
      // Upgrades (-mk2/-mk3): mesmo jeito do projétil normal, na cor da brasa; o Mk III solta brasas
      const [base, mk] = key.split('-mk');
      this.level = mk ? Number(mk) - 1 : 0;
      this.magic = MAGIC_PROJECTILES.includes(base);
      this.tech = TECH.includes(base);
      const up = this.magic ? (this.level === 2 ? MK3_COLOR[base] : TIDE) : this.tech ? techColor(base, this.level) : EMBER;
      this.style = { ...(STYLES[base] ?? {}), ...(this.level ? { color: up } : {}) };
      s.setTexture(key).play(`${key}-fly`);
      this.trailIn = 0;
    }
    this.color = this.style.color ?? color;
    const [r, alpha] = this.style.glow ?? [0, 0];
    if (r && !this.glow) {
      this.glow = s.scene.add.image(s.x, s.y, 'glow').setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
    }
    // Mk III das magias (tempestade abissal): brilho bem maior e mais forte
    const wow = this.magic && this.level === 2;
    this.glow?.setVisible(!!r).setTint(this.color).setAlpha(wow ? Math.min(0.8, alpha * 1.6) : alpha).setScale((r * (wow ? 1.8 : 1)) / GLOW_TEX_R);
    if (!this.lit) {
      // Registra uma vez: o raio é lido a cada quadro (0 quando o projétil não está voando)
      this.lit = true;
      const lights = lightingOf(s.scene);
      lights?.follow(s, () => (s.active && s.visible ? (this.style.light ?? 0) * (this.magic && this.level === 2 ? 1.6 : 1) : 0), 0, () => this.color);
      // Na luz por pixel o projétil fica por cima dela: senão sumiria no breu
      if (lights?.shade) s.setDepth(LIGHT_DEPTH + 0.5);
    }
  }

  /** `vx` decide o lado da onda de choque (que não gira) */
  update(delta: number, vx: number) {
    const s = this.sprite;
    if (this.style.upright) s.setRotation(0).setFlipX(vx < 0);
    this.glow?.setPosition(s.x, s.y);
    const trail = this.style.trail;
    if (!trail) return;
    this.trailIn -= delta;
    if (this.trailIn > 0) return;
    this.trailIn = TRAIL_MS;
    const back = s.rotation + Math.PI;
    // O rastro sai da traseira (foguete: do escape)
    const off = trail === 'smoke' ? 10 : trail === 'streak' ? 4 : 0;
    const x = s.x + Math.cos(back) * off;
    const y = s.y + Math.sin(back) * off;
    if (trail === 'sparkle') emitter(s.scene, trail, this.color).emitParticleAt(x + Phaser.Math.Between(-8, 8), y + Phaser.Math.Between(-8, 8));
    else if (trail === 'fuse') emitter(s.scene, trail, this.color).emitParticleAt(s.x, s.y - 6);
    else if (trail === 'drip' || trail === 'dust') {
      if (Math.random() < 0.35) emitter(s.scene, trail, this.color).emitParticleAt(x, y + 4);
    } else if (trail === 'ember') emitter(s.scene, trail, this.color).emitParticleAt(x + Phaser.Math.Between(-10, 10), y + 10);
    else emitter(s.scene, trail, this.color).emitParticleAt(x, y);
    // Foguete: além da fumaça, chama curta no escape
    if (trail === 'smoke') emitter(s.scene, this.tech && this.level === 2 ? 'sparkle' : 'fuse', this.tech && this.level === 2 ? CYAN : 0xff8a2e).emitParticleAt(x, y);
    // Mk III: brasas soltas atrás do projétil
    if (this.level >= 2 && Math.random() < 0.6)
      emitter(s.scene, this.magic || this.tech ? 'sparkle' : 'ember', this.magic ? TIDE : this.tech ? CYAN : EMBER).emitParticleAt(x + Phaser.Math.Between(-4, 4), y + Phaser.Math.Between(-4, 4));
  }

  stop() {
    this.glow?.setVisible(false);
  }

  destroy() {
    this.glow?.destroy();
  }
}
