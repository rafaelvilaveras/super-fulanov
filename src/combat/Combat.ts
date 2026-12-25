import Phaser from 'phaser';
import { TILE } from '../data/tiles';
import type { Heat } from '../art/heat';
import { isGun, type WeaponDef, type WeaponId } from '../data/weapons';
import { Missile } from '../entities/Missile';
import { shotHeat } from '../entities/projectileLook';
import type { Clutter } from '../systems/Clutter';
import type { Fx } from '../systems/Fx';
import type { Sanctuary } from '../systems/Sanctuary';
import { bodiesOverlap, bodyContains, HEAD_MULT, isHead, sameTeam, type Hit, type Matter, type Shape, type Target } from './types';
import { VisualRenderer, type Visual } from './visuals';

/** Empurrão: px/s por ponto de dano (vezes o multiplicador da arma), com teto */
const KNOCK_PER_DAMAGE = 8;
const KNOCK_MAX = 900;
const TRACE_STEP = 4;
/** Som do projétil que se desmancha na parede (os outros batem na pedra) */
const SPLAT: Partial<Record<Heat, Matter>> = { acid: 'jelly', tide: 'jelly', hex: 'mist', coral: 'shell' };
/** Ponta da arma de quem não diz a dela (WeaponDef.barrel) */
const BARREL = 18;
/** Objetos do cenário que um tiro quebra pelo caminho: mais um a cada tanto de dano */
const PUNCH = 40;
const punch = (damage: number) => 1 + Math.floor(damage / PUNCH);
/** Projétil mais lento que isto (px/s) só encosta neles */
const NUDGE = 140;
/** Tiro aparado: vezes a velocidade e o dano com que veio, e quanto quem o disparou fica aberto se for pego por ele (ms) */
const RETURN = { speed: 1.7, damage: 2.5, daze: 1500 };

/** gunTip: boca do cano desenhada; só o clarão e o começo do traço saem dela (o tiro em si sai da linha da mira) */
export type Shooter = Target & { x: number; y: number; gunTip?: () => { x: number; y: number } };

/** Parede para tiros e som: tile com colisão, menos grade e viga (passam entre as barras e a treliça) */
function solidAt(ground: Phaser.Tilemaps.TilemapLayer, x: number, y: number) {
  const t = ground.getTileAtWorldXY(x, y);
  return !!t?.collides && t.index !== TILE.GRATE && t.index !== TILE.BEAM;
}

/** Linha livre entre dois pontos (sem parede no meio) */
export function clearLine(ground: Phaser.Tilemaps.TilemapLayer, x1: number, y1: number, x2: number, y2: number) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  for (let d = 8; d < dist; d += 8) {
    if (solidAt(ground, x1 + ((x2 - x1) * d) / dist, y1 + ((y2 - y1) * d) / dist)) return false;
  }
  return true;
}

/** Golpe de perto já medido (lâmina e braço do Ato 2) */
export interface Blow {
  weapon: WeaponId;
  damage: number;
  /** Rumo do golpe: para onde jorra o sangue */
  dx: number;
  dy: number;
  /** Empurrão (px/s) */
  kx: number;
  ky: number;
  crush?: boolean;
  stun?: number;
  /** Tira mais pedaços de quem morre */
  deep?: boolean;
  /** Corrói: não tira sangue nem faz recuar */
  seep?: boolean;
}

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
/** Duas casas: direções que vão pela rede */
const r100 = (v: number) => Math.round(v * 100) / 100;

/**
 * Regras de dano e disparo de todas as armas, para todos os alvos da cena.
 * Eventos: `hit` (alvo, golpe, morreu?), `fired` (quem atirou, arma, x, y), `explode` (x, y, raio) e `visual` (efeito já
 * desenhado, para repassar na rede).
 */
export class Combat extends Phaser.Events.EventEmitter {
  readonly targets = new Set<Target>();
  readonly missiles: Phaser.Physics.Arcade.Group;
  /** Lugares seguros (campanha): o tiro de monstro se desfaz na borda */
  sanctuary?: Sanctuary;
  /** Objetos do cenário que quebram: os golpes avisam por onde passaram */
  clutter?: Clutter | null;
  /** Congela o mundo por alguns ms: o peso de um golpe (a cena liga) */
  freeze: (ms: number) => void = () => {};
  private visuals: VisualRenderer;

  constructor(
    scene: Phaser.Scene,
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

  /** Dispara a arma. Retorna se gastou munição. */
  fire(shooter: Shooter, def: WeaponDef, x: number, y: number, angle: number): boolean {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const barrel = def.barrel ?? BARREL;
    const mx = x + dx * barrel;
    const my = y + dy * barrel;
    const tip = shooter.gunTip?.() ?? { x: mx, y: my };
    this.emit('fired', shooter, def, x, y);
    // O feixe tem som contínuo próprio
    const lv = def.level ? { lv: def.level } : {};
    if (def.kind !== 'beam' && isGun(def.id)) this.show({ k: 'shot', w: def.id, x: r(tip.x), y: r(tip.y), dx, dy, ...lv }, shooter.gunTip && (() => shooter.gunTip!()));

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
          this.clutter?.line(x, y, tr.x, tr.y, def.damage, punch(def.damage));
          if (tr.target) {
            const head = isHead(tr.target, tr.y);
            const sum = struck.get(tr.target) ?? { damage: 0, head: false, dx: Math.cos(a), dy: Math.sin(a) };
            sum.damage += def.damage * (head ? HEAD_MULT : 1);
            sum.head ||= head;
            struck.set(tr.target, sum);
          }
          // Parede ou alvo que não sangra: o tiro faísca quando chega
          const hard = tr.wall || (tr.target && tr.target.blood === undefined);
          this.show({
            k: 'tracer', w: def.id, x1: r(tip.x), y1: r(tip.y), x2: r(tr.x), y2: r(tr.y), ...lv,
            ...(hard ? { hit: tr.target?.matter ?? 'stone' } : {}), ...(shooter.team === 'monster' ? { m: 1 } : {}),
          });
        }
        // O dano já vem com a cabeça somada (multiplicador 1 no apply)
        for (const [t, hit] of struck) this.apply(t, hit.damage, hit.damage, hit.dx, hit.dy, shooter, def, false, false, hit.head, 1);
        return true;
      }

      case 'beam': {
        // Atravessa os alvos até a parede; cada alvo já atravessado reduz o dano dos de trás
        const tr = this.trace(x, y, angle, def.range ?? 200, shooter, true);
        this.clutter?.line(x, y, tr.x, tr.y, def.damage);
        // Cabeça só conta no primeiro alvo; os de trás levam o dano normal reduzido
        tr.passed.forEach((t, i) => {
          const damage = Math.max(1, Math.round(def.damage * (def.pierce ?? 1) ** i));
          this.apply(t, damage, damage, dx, dy, shooter, def, false, false, i === 0 && isHead(t, tr.firstY));
        });
        this.show({ k: 'beam', x1: r(tip.x), y1: r(tip.y), x2: r(tr.x), y2: r(tr.y), ...lv });
        return true;
      }

      // Lâmina e braço têm golpes próprios (entities/duel/)
      default:
        return false;
    }
  }

  /** Quem `by` pode ferir agora */
  foes(by: Target) {
    return [...this.targets].filter((t) => t !== by && t.alive && !sameTeam(by, t));
  }

  /** Dá um golpe de lâmina ou de braço em `target`. Devolve se o matou. */
  wound(target: Target, by: Target, { weapon, damage, dx, dy, kx, ky, crush, stun, deep, seep }: Blow) {
    const amount = Math.max(1, Math.round(damage * (by.damageScale ?? 1)));
    return this.land(target, { damage: amount, kx, ky, attacker: by, weapon, crush, stun, seep }, dx, dy, deep);
  }

  /** Tiro aparado: volta para quem o disparou (ou por onde veio), mais rápido e mais forte */
  returnShot(m: Missile, by: Target) {
    const { owner } = m;
    const v = m.body.velocity;
    const speed = Math.max(420, Math.hypot(v.x, v.y) * RETURN.speed);
    const at = owner?.alive ? owner.body.center : null;
    const angle = at ? Math.atan2(at.y - m.y, at.x - m.x) : Math.atan2(-v.y, -v.x);
    m.turnBack(by, angle, speed, RETURN.damage);
  }

  /**
   * Projétil de monstro (ácido, onda de choque, pedra): sem efeito de disparo de arma.
   * `speed` troca a velocidade da definição (ex.: leque de vômito com velocidades diferentes). Devolve o projétil
   * (null: já há projéteis demais no mundo).
   */
  launch(owner: Target, def: WeaponDef, x: number, y: number, angle: number, speed = def.speed) {
    const m = this.missiles.get() as Missile | null;
    if (!m) return null;
    m.fire(owner, speed === def.speed ? def : { ...def, speed }, x, y, angle);
    m.onExpire = (expired) => (expired.def.splash ? this.impact(expired, null) : expired.kill());
    return m;
  }

  /** Desfaz no ar os tiros dos monstros (o chefe trocou de forma ou morreu: durante a cena ninguém se fere) */
  hush() {
    for (const m of this.missiles.getChildren() as Missile[]) {
      if (!m.active || m.owner?.team !== 'monster') continue;
      this.show({ k: 'spark', x: r(m.x), y: r(m.y), h: shotHeat(m.def.texture) });
      m.kill();
    }
  }

  /** Parede rachada neste ponto? */
  cracked(x: number, y: number) {
    return this.ground.getTileAtWorldXY(x, y)?.index === TILE.CRACKED;
  }
  /** Rocha neste ponto? (`beams`: vigas e grades também contam) */
  solid(x: number, y: number, beams = false) {
    return beams ? !!this.ground.getTileAtWorldXY(x, y)?.collides : solidAt(this.ground, x, y);
  }

  /** Visão dos inimigos e alcance das explosões */
  clearLine(x1: number, y1: number, x2: number, y2: number) {
    return clearLine(this.ground, x1, y1, x2, y2);
  }

  /** Projéteis encostando em alvos (chamar no update da cena). */
  update() {
    for (const m of this.missiles.getChildren() as Missile[]) {
      if (!m.active) continue;
      if (m.owner?.team === 'monster' && this.sanctuary?.contains(m.x, m.y)) {
        this.show({ k: 'ward', x: r(m.x), y: r(m.y) });
        m.kill();
        continue;
      }
      this.plow(m);
      for (const t of this.targets) {
        if (t === m.owner || sameTeam(m.owner, t) || !t.alive || !bodiesOverlap(m.body, t.body)) continue;
        if (!t.deflect?.(m)) this.impact(m, t);
        break;
      }
    }
  }

  /** O projétil atravessa os objetos do cenário e os quebra, até perder a força */
  private plow(m: Missile) {
    const { x, y } = m.body.velocity;
    const speed = Math.hypot(x, y);
    const left = punch(m.def.splash?.damage ?? m.def.damage) - m.plowed;
    if (this.clutter && left > 0 && speed > NUDGE) m.plowed += this.clutter.sweep(m.body, x / speed, y / speed, m.def.damage, 150, left);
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
      if (solidAt(this.ground, px, py)) return { x: px, y: py, target: null, wall: true, passed, firstY };
      if (ignore?.team === 'monster' && this.sanctuary?.contains(px, py)) return { x: px, y: py, target: null, wall: false, passed, firstY };
      for (const t of this.targets) {
        if (t === ignore || sameTeam(ignore, t) || !t.alive || passed.includes(t) || !bodyContains(t.body, px, py)) continue;
        if (!pierce) return { x: px, y: py, target: t, wall: false, passed, firstY: py };
        if (!passed.length) firstY = py;
        passed.push(t);
      }
    }
    return { x: x + dx * range, y: y + dy * range, target: null, wall: false, passed, firstY };
  }

  /** Projétil acertou um alvo (ou a parede, com target null). */
  private impact(m: Missile, target: Target | null) {
    const { def, owner, sender, x, y } = m;
    const vx = m.body.velocity.x;
    const vy = m.body.velocity.y;
    m.kill();
    if (target) {
      const len = Math.hypot(vx, vy) || 1;
      const head = isHead(target, m.body.center.y);
      this.apply(target, def.damage, def.damage, vx / len, vy / len, owner, def, !!def.instakill, false, head);
      if (target === sender && target.alive) target.daze?.(RETURN.daze);
    }
    if (def.splash) this.explode(x, y, def, owner, target);
    else {
      const h = shotHeat(def.texture);
      // Quem sangra já tem o som do golpe no sangue
      const snd = target ? (target.blood === undefined ? (target.matter ?? 'stone') : undefined) : (SPLAT[h] ?? 'stone');
      this.show({ k: 'spark', x: r(x), y: r(y), h, ...(snd ? { snd } : {}) });
    }
  }

  /** Dano em área: cai com a distância, não atravessa parede. Pega quem atirou também (dano inteiro). */
  private explode(x: number, y: number, def: WeaponDef, owner: Target | null, direct: Target | null) {
    const { damage, radius } = def.splash!;
    for (const t of this.targets) {
      if (!t.alive || t === direct || (t !== owner && sameTeam(owner, t))) continue;
      const c = closestPoint(t.body, x, y);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d >= radius || !this.clearLine(x, y, t.body.center.x, t.body.center.y)) continue;
      const full = Math.round(damage * (1 - d / radius));
      const ox = t.body.center.x - x;
      const oy = t.body.center.y - y;
      const len = Math.hypot(ox, oy);
      const [kx, ky] = len < 1 ? [0, -1] : [ox / len, oy / len];
      this.apply(t, full, full, kx, ky, owner, def, !!def.instakill, true);
    }
    this.show({ k: 'boom', x: r(x), y: r(y), r: radius, h: shotHeat(def.texture) });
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
    this.land(target, hit, dirX, dirY, splash || instakill || hit.damage >= 50);
  }

  /** Entrega o golpe. Quem sangra: jato na direção dele; morrendo, vira pedaços (`deep`: mais pedaços) */
  private land(target: Target, hit: Hit, dirX: number, dirY: number, deep = false) {
    const died = target.takeHit(hit);
    this.emit('hit', target, hit, died);
    if (target.blood !== undefined && (hit.damage > 0 || died)) {
      const c = target.body.center;
      const n = Math.round(Phaser.Math.Clamp(hit.damage * 0.5, 3, 30));
      if (!hit.seep) this.show({ k: 'blood', x: r(c.x), y: r(c.y), dx: r100(dirX), dy: r100(dirY), n, c: target.blood, ...(target.matter ? { m: target.matter } : {}) });
      if (died) this.show({ k: 'gibs', x: r(c.x), y: r(c.y), n: deep ? 14 : 8, c: target.blood });
    }
    return died;
  }

  /** Desenha um efeito e avisa quem repassa pela rede; `tip` = boca do cano de quem atirou (só aqui, não vai pela rede) */
  show(v: Visual, tip?: () => { x: number; y: number }) {
    this.visuals.render(v, tip);
    this.emit('visual', v);
  }
}

export function closestPoint(b: Pick<Shape, 'x' | 'y' | 'right' | 'bottom'>, x: number, y: number) {
  return { x: Phaser.Math.Clamp(x, b.x, b.right), y: Phaser.Math.Clamp(y, b.y, b.bottom) };
}
