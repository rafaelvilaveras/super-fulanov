import Phaser from 'phaser';
import { SHOULDER_TO_GRIP, weaponHold } from '../art/sprites';
import { TILE } from '../data/tiles';
import type { WeaponDef } from '../data/weapons';
import { Missile } from '../entities/Missile';
import type { Fx } from '../systems/Fx';
import { bodiesOverlap, bodyContains, HEAD_MULT, isHead, sameTeam, type Hit, type Target } from './types';
import { VisualRenderer, type Visual } from './visuals';

/** Empurrão: px/s por ponto de dano (vezes o multiplicador da arma), com teto */
const KNOCK_PER_DAMAGE = 8;
const KNOCK_MAX = 900;
const TRACE_STEP = 4;
/** Cano das armas sem textura (ataques de monstros): distância da empunhadura até a ponta */
const BARREL = 18;

export type Shooter = Target & { x: number; y: number };

interface TraceResult {
  x: number;
  y: number;
  target: Target | null;
  wall: boolean;
  /** Alvos atravessados, em ordem (só com `pierce`) */
  passed: Target[];
  /** Altura em que o primeiro alvo atravessado foi atingido */
  firstY: number;
}

const r = Math.round;

/**
 * Regras de dano e disparo de todas as armas, para todos os alvos da cena.
 * Eventos: `hit` (alvo, golpe, morreu?) e `visual` (efeito já desenhado, para repassar na rede).
 */
export class Combat extends Phaser.Events.EventEmitter {
  readonly targets = new Set<Target>();
  readonly missiles: Phaser.Physics.Arcade.Group;
  private visuals: VisualRenderer;
  private barrels = new Map<string, number>();

  constructor(
    private scene: Phaser.Scene,
    private ground: Phaser.Tilemaps.TilemapLayer,
    fx: Fx,
  ) {
    super();
    this.visuals = new VisualRenderer(scene, fx, ground);
    this.missiles = scene.physics.add.group({ classType: Missile, maxSize: 64 });
    // Granadas quicam na parede (menos na rachada, onde explodem); o resto explode/some
    // (grades e vigas deixam passar tiros: dá para atirar de cima de uma plataforma)
    scene.physics.add.collider(
      this.missiles,
      ground,
      (m, t) => {
        const missile = m as Missile;
        if (!missile.def.bounce || (t as Phaser.Tilemaps.Tile).index === TILE.CRACKED) this.impact(missile, null);
      },
      (_m, t) => {
        const index = (t as Phaser.Tilemaps.Tile).index;
        return index !== TILE.GRATE && index !== TILE.BEAM;
      },
    );
  }

  /** Dispara a arma. Retorna se gastou munição (a Serra só gasta quando acerta). */
  fire(shooter: Shooter, def: WeaponDef, x: number, y: number, angle: number): boolean {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const barrel = this.barrel(def);
    const mx = x + dx * barrel;
    const my = y + dy * barrel;
    // O feixe tem som contínuo próprio
    // (o chicote desenha o próprio golpe: sem clarão na boca)
    if (def.kind !== 'beam') this.show({ k: 'shot', w: def.id, x: r(mx), y: r(my), dx, dy, ...(def.level ? { c: def.color } : {}), ...(def.whip ? { nf: 1 } : {}) });

    switch (def.kind) {
      case 'projectile': {
        const m = this.missiles.get() as Missile | null;
        if (!m) return false; // limite de projéteis no mundo
        m.onExpire = (expired) => (expired.def.splash ? this.impact(expired, null) : expired.kill());
        m.fire(shooter, def, mx, my, angle);
        return true;
      }

      case 'hitscan': {
        const spread = Phaser.Math.DegToRad(def.spread ?? 0);
        // Chumbos que acertam o mesmo alvo viram um golpe só (soma; cabeça conta por chumbo): assim a
        // invencibilidade curta depois de um tiro não engole o resto da rajada da escopeta
        const struck = new Map<Target, { damage: number; head: boolean; dx: number; dy: number }>();
        for (let i = 0; i < (def.pellets ?? 1); i++) {
          const a = angle + spread * Phaser.Math.FloatBetween(-1, 1);
          const tr = this.trace(x, y, a, def.range ?? 800, shooter);
          if (tr.target) {
            const head = isHead(tr.target, tr.y);
            const sum = struck.get(tr.target) ?? { damage: 0, head: false, dx: Math.cos(a), dy: Math.sin(a) };
            sum.damage += def.damage * (head ? HEAD_MULT : 1);
            sum.head ||= head;
            struck.set(tr.target, sum);
          }
          else if (tr.wall) this.show({ k: 'spark', x: r(tr.x), y: r(tr.y) });
          this.show({ k: 'tracer', w: def.id, x1: r(mx), y1: r(my), x2: r(tr.x), y2: r(tr.y), c: def.color, ...(def.level ? { lv: def.level } : {}) });
        }
        // O dano já vem com a cabeça somada (multiplicador 1 no apply)
        for (const [t, hit] of struck) this.apply(t, hit.damage, hit.damage, hit.dx, hit.dy, shooter, def, false, false, hit.head, 1);
        return true;
      }

      case 'beam': {
        // Atravessa os alvos até a parede; cada alvo já atravessado reduz o dano dos de trás
        const tr = this.trace(x, y, angle, def.range ?? 200, shooter, true);
        // Cabeça só conta no primeiro alvo; os de trás levam o dano normal reduzido
        tr.passed.forEach((t, i) => {
          const damage = Math.max(1, Math.round(def.damage * (def.pierce ?? 1) ** i));
          this.apply(t, damage, damage, dx, dy, shooter, def, false, false, i === 0 && isHead(t, tr.firstY));
        });
        this.show({ k: 'beam', x1: r(mx), y1: r(my), x2: r(tr.x), y2: r(tr.y), c: def.color, ...(def.level ? { lv: def.level } : {}) });
        return true;
      }

      case 'melee': {
        if (def.whip) return this.whip(shooter, def, x, y, angle);
        // Lâmina logo à frente do canhão
        const reach = def.range ?? 32;
        const bx = x + dx * reach * 0.6;
        const by = y + dy * reach * 0.6;
        this.show({ k: 'spark', x: r(bx), y: r(by) });
        for (const t of this.targets) {
          if (t === shooter || !t.alive) continue;
          const c = closestPoint(t.body, bx, by);
          if (Math.hypot(c.x - bx, c.y - by) > reach / 2) continue;
          this.apply(t, def.damage, def.damage, dx, dy, shooter, def, !!def.instakill);
          return true;
        }
        return false;
      }
    }
  }

  /**
   * Chicote: varre uma faixa de ~16 px de largura do ombro até o alcance (ou a parede) e acerta, de uma vez,
   * todos os alvos nela (o desenho do golpe fica com o atirador, ver WhipLash).
   */
  private whip(shooter: Shooter, def: WeaponDef, x: number, y: number, angle: number) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const reach = def.range ?? 112;
    let end = reach;
    for (let d = 8; d <= reach; d += TRACE_STEP) {
      if (this.solidAt(x + dx * d, y + dy * d)) {
        end = d;
        this.show({ k: 'spark', x: r(x + dx * d), y: r(y + dy * d), snd: true });
        break;
      }
    }
    let hit = false;
    for (const t of this.targets) {
      if (t === shooter || sameTeam(shooter, t) || !t.alive) continue;
      for (let d = 4; d <= end; d += 6) {
        const px = x + dx * d;
        const py = y + dy * d;
        const c = closestPoint(t.body, px, py);
        if (Math.hypot(c.x - px, c.y - py) > 8) continue;
        this.apply(t, def.damage, def.damage, dx, dy, shooter, def, !!def.instakill);
        hit = true;
        break;
      }
    }
    return hit;
  }

  /**
   * Projétil de monstro (ácido, onda de choque, pedra): sem efeito de disparo de arma.
   * `speed` troca a velocidade da definição (ex.: leque de vômito com velocidades diferentes).
   */
  launch(owner: Target, def: WeaponDef, x: number, y: number, angle: number, speed = def.speed) {
    const m = this.missiles.get() as Missile | null;
    if (!m) return;
    m.fire(owner, speed === def.speed ? def : { ...def, speed }, x, y, angle);
    m.onExpire = (expired) => (expired.def.splash ? this.impact(expired, null) : expired.kill());
  }

  /** Distância da empunhadura até a ponta do cano, pelo desenho da arma (onde nascem projéteis e faíscas) */
  private barrel(def: WeaponDef) {
    let b = this.barrels.get(def.id);
    if (b === undefined) {
      // ombro → cabo (coronha junto ao ombro) + cabo → boca do cano (desenho da arma)
      const hold = weaponHold(this.scene, def.id);
      b = hold ? SHOULDER_TO_GRIP[0] + hold.width - hold.pivot[0] - 1 : BARREL;
      this.barrels.set(def.id, b);
    }
    return b;
  }

  /** Linha livre entre dois pontos (sem parede no meio): visão dos inimigos */
  clearLine(x1: number, y1: number, x2: number, y2: number) {
    return !this.wallBetween(x1, y1, x2, y2);
  }

  /** Projéteis encostando em alvos (chamar no update da cena). */
  update() {
    for (const m of this.missiles.getChildren() as Missile[]) {
      if (!m.active) continue;
      for (const t of this.targets) {
        if (t === m.owner || sameTeam(m.owner, t) || !t.alive || !bodiesOverlap(m.body, t.body)) continue;
        this.impact(m, t);
        break;
      }
    }
  }

  /** Linha reta até a primeira parede ou alvo (com `pierce`, atravessa alvos e só para na parede). */
  trace(x: number, y: number, angle: number, range: number, ignore: Target | null, pierce = false): TraceResult {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const passed: Target[] = [];
    let firstY = y;
    for (let d = 0; d <= range; d += TRACE_STEP) {
      const px = x + dx * d;
      const py = y + dy * d;
      if (this.solidAt(px, py)) return { x: px, y: py, target: null, wall: true, passed, firstY };
      for (const t of this.targets) {
        if (t === ignore || sameTeam(ignore, t) || !t.alive || passed.includes(t) || !bodyContains(t.body, px, py)) continue;
        if (!pierce) return { x: px, y: py, target: t, wall: false, passed, firstY: py };
        if (!passed.length) firstY = py;
        passed.push(t);
      }
    }
    return { x: x + dx * range, y: y + dy * range, target: null, wall: false, passed, firstY };
  }

  /** Parede para tiros: tile com colisão, menos grade e viga (os tiros passam entre as barras e a treliça) */
  private solidAt(x: number, y: number) {
    const t = this.ground.getTileAtWorldXY(x, y);
    return !!t?.collides && t.index !== TILE.GRATE && t.index !== TILE.BEAM;
  }

  private wallBetween(x1: number, y1: number, x2: number, y2: number) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    for (let d = 8; d < dist; d += 8) {
      if (this.solidAt(x1 + ((x2 - x1) * d) / dist, y1 + ((y2 - y1) * d) / dist)) return true;
    }
    return false;
  }

  /** Projétil acertou um alvo (ou a parede, com target null). */
  private impact(m: Missile, target: Target | null) {
    const { def, owner, x, y } = m;
    const vx = m.body.velocity.x;
    const vy = m.body.velocity.y;
    m.kill();
    if (target) {
      const len = Math.hypot(vx, vy) || 1;
      const head = isHead(target, m.body.center.y);
      this.apply(target, def.damage, def.damage, vx / len, vy / len, owner, def, !!def.instakill, false, head);
    }
    if (def.splash) this.explode(x, y, def, owner, target);
    else if (!target) this.show({ k: 'spark', x: r(x), y: r(y), snd: true });
  }

  /** Dano em área: cai com a distância, não atravessa parede. Pega quem atirou também (dano inteiro). */
  private explode(x: number, y: number, def: WeaponDef, owner: Target | null, direct: Target | null) {
    const { damage, radius } = def.splash!;
    for (const t of this.targets) {
      if (!t.alive || t === direct || (t !== owner && sameTeam(owner, t))) continue;
      const c = closestPoint(t.body, x, y);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d >= radius || this.wallBetween(x, y, t.body.center.x, t.body.center.y)) continue;
      const full = Math.round(damage * (1 - d / radius));
      const ox = t.body.center.x - x;
      const oy = t.body.center.y - y;
      const len = Math.hypot(ox, oy);
      const [kx, ky] = len < 1 ? [0, -1] : [ox / len, oy / len];
      this.apply(t, full, full, kx, ky, owner, def, !!def.instakill, true);
    }
    this.show({ k: 'boom', x: r(x), y: r(y), r: radius, c: def.color });
    this.emit('explode', x, y, radius);
  }

  private apply(
    target: Target,
    damage: number,
    knockDamage: number,
    dirX: number,
    dirY: number,
    attacker: Target | null,
    def: WeaponDef,
    instakill = false,
    splash = false,
    head = false,
    headMult = HEAD_MULT,
  ) {
    const scale = attacker?.damageScale ?? 1;
    const k = Math.min(KNOCK_MAX, knockDamage * scale * KNOCK_PER_DAMAGE * def.knockback);
    // Dano sempre inteiro (arredondado; o que era > 0 tira ao menos 1)
    const raw = damage * scale * (head ? headMult : 1);
    const hit: Hit = { damage: raw > 0 ? Math.max(1, Math.round(raw)) : 0, instakill, kx: dirX * k, ky: dirY * k, attacker, weapon: def.id, splash, head };
    const died = target.takeHit(hit);
    this.emit('hit', target, hit, died);
    // Quem sangra: jato na direção do golpe; morrendo, vira pedaços (explosão e golpe forte: mais pedaços)
    if (target.blood !== undefined && (hit.damage > 0 || died)) {
      const c = target.body.center;
      const n = Math.round(Phaser.Math.Clamp(hit.damage * 0.5, 3, 30));
      this.show({ k: 'blood', x: r(c.x), y: r(c.y), dx: Math.round(dirX * 100) / 100, dy: Math.round(dirY * 100) / 100, n, c: target.blood });
      if (died) this.show({ k: 'gibs', x: r(c.x), y: r(c.y), n: splash || instakill || hit.damage >= 50 ? 14 : 8, c: target.blood });
    }
  }

  /** Desenha um efeito e avisa quem repassa pela rede. */
  show(v: Visual) {
    this.visuals.render(v);
    this.emit('visual', v);
  }

}

function closestPoint(b: Phaser.Physics.Arcade.Body, x: number, y: number) {
  return { x: Phaser.Math.Clamp(x, b.x, b.right), y: Phaser.Math.Clamp(y, b.y, b.bottom) };
}
