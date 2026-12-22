import Phaser from 'phaser';
import type { Combat } from '../combat/Combat';
import { TILE, tileFrame, tileSheet } from '../data/tiles';
import { TILE_SIZE as TS } from '../config';
import { weaponPhase, WEAPON_PHASE } from '../data/campaign';
import { actOf } from '../data/rooms';
import { weaponName, WEAPONS, type WeaponId } from '../data/weapons';
import { applyWeaponLevels } from './State';
import { addCrackedGlow, addLava, addSecretHint, addSecretVeil, addTorch, FAKE_WALL_DEPTH, Gate, liftSecretVeil, JumpPad, KEY_COLORS, KeyPickup, Lever, Rune, WeaponPickup } from '../entities/LevelProps';
import type { Player } from '../entities/Player';
import { TOAST } from '../scenes/UIScene';
import { sfx } from './Audio';
import type { Fx } from './Fx';
import type { Area, Room } from './Rooms';
import { Water, WATER_DEPTH } from './Water';
import type { LevelSave } from './Save';

/** O que a cena faz quando o nível pede */
export interface LevelHooks {
  /** Chegou à saída (`to` = próxima fase) */
  exit(to: string): void;
  /** Entrou na arena do chefe: acordar o chefe */
  bossStart(arena: Area): void;
  /** Alavanca/olho rúnico abriu algo em (x, y): mostrar o lugar e chamar `open` quando a câmera chegar */
  reveal(x: number, y: number, open: () => void): void;
  /** Fase com cenário desenhado: a rocha que tapa os segredos é dele */
  scenery?: {
    /** Segredo em `at` ("x,y") achado agora (ou antes: `instant`) */
    unveil(at: string, instant?: boolean): void;
    /** Uma parede caiu */
    rockChanged(): void;
  };
}

/** Espinhos: o dano cresce a cada golpe seguido (10, 20, 30...); sair deles por um tempo zera a conta */
/** Espera entre o aviso do segredo e o dos 100% */
const COMPLETE_DELAY_MS = 1600;
/** Id de um monstro do mapa (posição de nascimento) */
export const enemyId = (e: { x: number; y: number }) => `${e.x},${e.y}`;
const SPIKE_BASE_DAMAGE = 10;
const SPIKE_DAMAGE_STEP = 10;
/** Maior que a invencibilidade depois do golpe (1 s): quem continua em cima segue na mesma sequência */
const SPIKE_STREAK_RESET_MS = 1500;
/** Transparência das paredes falsas depois que o segredo é achado */
const FAKE_FOUND_ALPHA = 0.45;
const CRACKED_COLOR = 0x6e3a28;
/** Ato 2: cor dos estilhaços de coral, da água e das correntes */
const CORAL_COLOR = 0xc8604e;
/** Quão rápido a corrente puxa a velocidade do jogador para a dela (por segundo) */
const CURRENT_PULL = 5;

/**
 * O que já mudou em cada fase (registry 'levels', gravado no save do checkpoint): portões, paredes,
 * chaves, armas pegas, chefe vencido, segredos, abates e tempo. Morrer volta ao que estava no save.
 */
export function levelState(registry: Phaser.Data.DataManager, room: string): LevelSave {
  let levels = registry.get('levels') as Record<string, LevelSave> | undefined;
  if (!levels) {
    levels = {};
    registry.set('levels', levels);
  }
  levels[room] ??= { opened: [], broken: [], taken: [], keys: [], secrets: [], kills: 0, timeMs: 0 };
  return levels[room];
}

/** Estatísticas da fase para a tela de fim */
export interface LevelStats {
  timeMs: number;
  kills: number;
  enemies: number;
  secrets: number;
  totalSecrets: number;
}

/** Armas pegas na campanha: { id → munição }, para continuarem com o jogador depois de morrer */
/** Armas pegas na campanha (ignora as que não existem mais, ex.: o Blaster de saves antigos) */
export const campaignArsenal = (registry: Phaser.Data.DataManager) =>
  Object.fromEntries(
    Object.entries((registry.get('arsenal') as Record<string, number | null> | undefined) ?? {}).filter(([id]) => id in WEAPONS),
  );

/** Monta e opera as mecânicas de nível de uma sala (campanha). */
export class Level {
  private gates = new Map<string, Gate>();
  /** Pulso vermelho de cada bloco de parede rachada ainda de pé ("x,y" do tile) */
  private crackedGlows = new Map<string, Phaser.GameObjects.Rectangle>();
  private state: LevelSave;
  /** Já pego nesta fase (fica no save): pacotes de munição dos segredos */
  isTaken(id: string) {
    return this.state.taken.includes(id);
  }
  markTaken(id: string) {
    if (!this.isTaken(id)) this.state.taken.push(id);
  }
  /** Paredes de coral de pé: área, tiles e desenhos (a investida quebra) */
  private corals: { area: Area; images: Phaser.GameObjects.Image[] }[] = [];
  private water!: Water;
  /** Golpes seguidos dos espinhos (o dano cresce com eles) */
  private spikeStreak = 0;
  private lastSpikeAt = -Infinity;

  constructor(
    private scene: Phaser.Scene,
    private room: Room,
    private roomKey: string,
    private player: Player,
    combat: Combat,
    private fx: Fx,
    private hooks: LevelHooks,
  ) {
    const { level, ground } = room;
    const st = (this.state = levelState(scene.registry, roomKey));
    const physics = scene.physics;
    const painted = !!hooks.scenery;

    for (const t of level.torches) addTorch(scene, t.x, t.y);

    // Paredes rachadas já quebradas continuam quebradas
    for (const cell of st.broken) {
      const [tx, ty] = cell.split(',').map(Number);
      ground.removeTileAt(tx, ty);
    }
    // As que ainda estão de pé pulsam em vermelho (quebram com explosão)
    ground.forEachTile((t) => {
      if (t.index !== TILE.CRACKED) return;
      this.crackedGlows.set(`${t.x},${t.y}`, addCrackedGlow(scene, t.getCenterX(), t.getCenterY(), t.width));
    });

    // Portões: bloqueiam até abrir; com chave, abrem ao encostar com ela
    for (const g of level.gates) {
      const gate = new Gate(scene, g, g.id, g.key, g.boss, painted);
      this.gates.set(g.id, gate);
      // Portão de entrada da arena começa aberto; chefe já vencido: tudo aberto
      if (st.opened.includes(g.id) || (g.boss === 'entry' && !this.bossDone) || (g.boss && this.bossDone)) gate.open(true);
      physics.add.collider(player, gate, () => {
        if (gate.key && st.keys.includes(gate.key)) this.openGate(gate.id);
      });
    }

    // Alavancas e runas: acionam ao levar tiro (são alvos do combate); a alavanca também ao encostar
    const triggers = [
      ...level.levers.map((l) => new Lever(scene, l.x, l.y, l.target, painted)),
      ...level.runes.map((r) => new Rune(scene, r.x, r.y, r.target)),
    ];
    for (const t of triggers) {
      if (st.opened.includes(t.target)) t.markUsed();
      else {
        combat.targets.add(t);
        t.once('activate', (target: string) => {
          combat.targets.delete(t);
          // Comporta: a água muda de nível
          if (this.water.has(target)) {
            const at = this.water.centerOf(target);
            if (!this.state.opened.includes(target)) this.state.opened.push(target);
            scene.time.delayedCall(250, () => this.hooks.reveal(at.x, at.y, () => this.water.sluice(target)));
            return;
          }
          const gate = this.gates.get(target);
          if (!gate) return;
          const at = gate.getCenter();
          scene.time.delayedCall(250, () => this.hooks.reveal(at.x, at.y, () => this.openGate(target)));
        });
      }
      if (t instanceof Lever) physics.add.overlap(player, t, () => t.activate());
    }

    // Chaves
    for (const k of level.keys) {
      const id = `key:${k.color}`;
      if (st.taken.includes(id)) continue;
      const item = new KeyPickup(scene, k.x, k.y, k.color, painted);
      physics.add.overlap(player, item, () => {
        if (!item.body.enable) return;
        item.collect();
        st.taken.push(id);
        st.keys.push(k.color);
        sfx.key();
        scene.game.events.emit(TOAST, KEY_COLORS[k.color]?.name ?? 'CHAVE', 'Abre o portão da mesma cor');
      });
    }

    // Armas da campanha
    for (const w of level.weapons) {
      const id = `weapon:${w.id}@${w.x},${w.y}`;
      const weapon = w.id as WeaponId;
      if (st.taken.includes(id) || !WEAPONS[weapon]) continue;
      const item = new WeaponPickup(scene, w.x, w.y, weapon);
      physics.add.overlap(player, item, () => {
        if (!item.body.enable) return;
        item.collect();
        st.taken.push(id);
        player.arsenal.give(weapon);
        player.arsenal.select(weapon);
        this.rememberArsenal();
        sfx.pickup();
        scene.game.events.emit(TOAST, WEAPONS[weapon].name.toUpperCase(), `Tecla ${WEAPONS[weapon].slot} ou Q/E troca de arma`);
      });
    }
    player.arsenal.on('change', () => this.rememberArsenal());

    // Jump pads
    for (const p of level.jumppads) {
      const pad = new JumpPad(scene, p, p.vx, p.vy, painted);
      physics.add.overlap(player, pad, () => {
        if (!pad.ready(scene.time.now)) return;
        player.launch(pad.vx, pad.vy);
        sfx.jumppad();
        fx.dust(player.x, player.y, 8);
      });
    }

    // Perigos: abismo e lava matam na hora
    for (const h of level.hazards) {
      if (h.kind === 'lava') addLava(scene, h);
      const zone = scene.add.zone(h.x + h.w / 2, h.y + h.h / 2, h.w, h.h);
      physics.add.existing(zone, true);
      physics.add.overlap(player, zone, () => player.fallDeath());
    }

    // Saída da fase
    for (const e of level.exits) {
      const zone = scene.add.zone(e.x + e.w / 2, e.y + e.h / 2, e.w, e.h);
      physics.add.existing(zone, true);
      let done = false;
      physics.add.overlap(player, zone, () => {
        if (done || player.dead) return;
        done = true;
        this.hooks.exit(e.to);
      });
    }

    // Arena do chefe: ao entrar, a entrada fecha e a luta começa
    for (const a of level.bossArenas) {
      if (this.bossDone) break;
      const zone = scene.add.zone(a.x + a.w / 2, a.y + a.h / 2, a.w, a.h);
      physics.add.existing(zone, true);
      let started = false;
      physics.add.overlap(player, zone, () => {
        if (started || player.dead) return;
        // Só fecha com o jogador inteiro dentro (sem prendê-lo no portão)
        if (player.body.left < a.x || player.body.right > a.x + a.w) return;
        started = true;
        for (const gate of this.gates.values()) if (gate.boss === 'entry') gate.close();
        this.hooks.bossStart(a);
      });
    }

    // Paredes falsas: o tile sai da camada (sem colisão) e é redesenhado na frente dos personagens
    const fakes: { image: Phaser.GameObjects.Image; tx: number; ty: number }[] = [];
    for (const f of level.fakeWalls)
      for (let ty = Math.floor(f.y / TS); ty < Math.ceil((f.y + f.h) / TS); ty++)
        for (let tx = Math.floor(f.x / TS); tx < Math.ceil((f.x + f.w) / TS); tx++) {
          const t = ground.getTileAt(tx, ty);
          if (!t) continue;
          const image = scene.add.image(t.getCenterX(), t.getCenterY(), tileSheet(), tileFrame(t.index)).setDepth(FAKE_WALL_DEPTH);
          fakes.push({ image, tx, ty });
          ground.removeTileAt(tx, ty);
        }

    // Ato 2: paredes de coral (sólidas até a investida quebrar; quebradas ficam em st.broken como as rachadas)
    for (const area of level.corals) {
      const images: Phaser.GameObjects.Image[] = [];
      for (let ty = Math.floor(area.y / TS); ty < Math.ceil((area.y + area.h) / TS); ty++)
        for (let tx = Math.floor(area.x / TS); tx < Math.ceil((area.x + area.w) / TS); tx++) {
          const t = ground.getTileAt(tx, ty);
          if (!t) continue;
          t.setVisible(false);
          images.push(scene.add.image(t.getCenterX(), t.getCenterY(), 'coral-wall').setDepth(-9).setFlipX((tx + ty) % 2 === 1));
        }
      if (images.length) this.corals.push({ area, images });
    }
    // Água: corpos com superfície móvel, fôlego e respiradouros (systems/Water.ts)
    this.water = new Water(scene, player, level.waters, level.vents, level.triggers, st.opened);
    // Correntes: riscos claros correndo no sentido da corrente
    for (const c of level.currents) {
      const speed = Math.hypot(c.vx, c.vy) || 1;
      scene.add
        .particles(0, 0, 'pixel', {
          x: { min: c.x, max: c.x + c.w },
          y: { min: c.y, max: c.y + c.h },
          speedX: c.vx * 0.8,
          speedY: c.vy * 0.8,
          lifespan: (Math.max(c.w, c.h) / speed) * 600,
          frequency: 40,
          alpha: { start: 0.5, end: 0 },
          scaleX: c.vx ? 3 : 0.8,
          scaleY: c.vy ? 3 : 0.8,
          tint: 0xc8fff4,
          blendMode: Phaser.BlendModes.ADD,
        })
        .setDepth(WATER_DEPTH);
    }

    // Segredos: câmaras no breu, com só um fio de poeira na entrada; contam na tela de fim de fase
    const known = level.secrets.map((sec) => `${sec.x},${sec.y}`);
    st.secrets = st.secrets.filter((id) => known.includes(id)); // a planta mudou desde o save
    const { scenery } = hooks;
    for (const sec of level.secrets) {
      const id = `${sec.x},${sec.y}`;
      const x0 = Math.floor(sec.x / TS), y0 = Math.floor(sec.y / TS);
      const x1 = Math.ceil((sec.x + sec.w) / TS) - 1, y1 = Math.ceil((sec.y + sec.h) / TS) - 1;
      // Paredes falsas encostadas na câmara ficam translúcidas depois de achada
      const near = fakes.filter((f) => f.tx >= x0 - 1 && f.tx <= x1 + 1 && f.ty >= y0 - 1 && f.ty <= y1 + 1);
      const reveal = () => near.forEach((f) => scene.tweens.add({ targets: f.image, alpha: FAKE_FOUND_ALPHA, duration: 500 }));
      if (st.secrets.includes(id)) {
        near.forEach((f) => f.image.setAlpha(FAKE_FOUND_ALPHA));
        scenery?.unveil(id, true);
        continue;
      }
      const veil = scenery ? null : addSecretVeil(scene, sec, TS);
      const hint = this.secretHint(x0, y0, x1, y1);
      const zone = scene.add.zone(sec.x + sec.w / 2, sec.y + sec.h / 2, sec.w, sec.h);
      physics.add.existing(zone, true);
      physics.add.overlap(player, zone, () => {
        if (st.secrets.includes(id)) return;
        st.secrets.push(id);
        if (veil) liftSecretVeil(scene, veil);
        scenery?.unveil(id);
        hint?.stop();
        reveal();
        sfx.rune();
        scene.game.events.emit(TOAST, 'SEGREDO ENCONTRADO', `${st.secrets.length} de ${level.secrets.length}`);
        // o aviso dos 100% vem depois do aviso do segredo
        scene.time.delayedCall(COMPLETE_DELAY_MS, () => this.checkComplete());
      });
    }

    // Explosões quebram paredes rachadas no raio
    const onExplode = (x: number, y: number, radius: number) => this.breakCracked(x, y, radius);
    combat.on('explode', onExplode);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => combat.off('explode', onExplode));
  }

  /** Poeira na entrada da câmara (x0..x1, y0..y1 em tiles): células vizinhas livres ou de viga */
  private secretHint(x0: number, y0: number, x1: number, y1: number) {
    const ground = this.room.ground;
    const open = (tx: number, ty: number) => {
      const t = ground.getTileAt(tx, ty);
      return !t || !t.collides || t.index === TILE.BEAM;
    };
    const cells: { tx: number; ty: number; dx: number; dy: number }[] = [];
    for (let tx = x0; tx <= x1; tx++) {
      if (open(tx, y0 - 1)) cells.push({ tx, ty: y0 - 1, dx: 0, dy: -1 });
      if (open(tx, y1 + 1)) cells.push({ tx, ty: y1 + 1, dx: 0, dy: 1 });
    }
    for (let ty = y0; ty <= y1; ty++) {
      if (open(x0 - 1, ty)) cells.push({ tx: x0 - 1, ty, dx: -1, dy: 0 });
      if (open(x1 + 1, ty)) cells.push({ tx: x1 + 1, ty, dx: 1, dy: 0 });
    }
    if (!cells.length) return null;
    const avg = (f: (c: (typeof cells)[0]) => number) => cells.reduce((s, c) => s + f(c), 0) / cells.length;
    const x = (avg((c) => c.tx) + 0.5) * TS, y = (avg((c) => c.ty) + 0.5) * TS;
    return addSecretHint(this.scene, x, y, cells[0].dx, cells[0].dy);
  }

  /** Inimigos (e outros grupos) também esbarram nos portões fechados */
  blockWith(group: Phaser.Physics.Arcade.Group) {
    for (const gate of this.gates.values()) this.scene.physics.add.collider(group, gate);
  }

  /** Monstro morto conta para a tela de fim de fase */
  addKill(id: string) {
    const st = this.state;
    st.kills++;
    st.killed ??= [];
    if (!st.killed.includes(id)) st.killed.push(id);
    this.checkComplete();
  }

  /** Monstros do mapa já mortos ao menos uma vez */
  private get uniqueKills() {
    const ids = new Set(this.room.enemies.map(enemyId));
    return (this.state.killed ?? []).filter((id) => ids.has(id)).length;
  }

  /** 100% da fase (todos os segredos + todos os monstros): as armas da fase sobem um nível */
  private checkComplete() {
    const st = this.state;
    if (st.complete || this.player.dead) return;
    if (this.uniqueKills < this.room.enemies.length || st.secrets.length < this.room.level.secrets.length) return;
    st.complete = true;
    const weapons = (Object.keys(WEAPON_PHASE) as WeaponId[]).filter((id) => weaponPhase(id, actOf(this.roomKey)) === this.roomKey);
    applyWeaponLevels(this.scene.registry, this.player.arsenal);
    const names = weapons.map((id) => weaponName(id, this.player.arsenal.levelOf(id)));
    sfx.rune();
    this.scene.game.events.emit(TOAST, 'FASE 100%', names.length ? names.join(' e ') : 'Tudo encontrado');
  }

  stats(): LevelStats {
    return {
      timeMs: this.state.timeMs,
      kills: this.uniqueKills,
      enemies: this.room.enemies.length,
      secrets: this.state.secrets.length,
      totalSecrets: this.room.level.secrets.length,
    };
  }

  /** Chamar a cada quadro: conta o tempo; espinhos machucam quem pisa */
  update(delta: number) {
    const p = this.player;
    if (p.dead) return;
    this.state.timeMs += delta;
    const b = p.body;
    this.updateWater(delta);
    const y = b.bottom - 4;
    for (const x of [b.left + 2, b.center.x, b.right - 2]) {
      if (this.room.ground.getTileAtWorldXY(x, y)?.index === TILE.SPIKES) {
        // No godmode os espinhos não machucam: volta ao último chão seguro (senão ficaria preso num poço sem saída)
        if (p.god) p.returnToSafeSpot();
        else {
          const now = this.scene.time.now;
          if (now - this.lastSpikeAt > SPIKE_STREAK_RESET_MS) this.spikeStreak = 0;
          const hp = p.vitals.hp;
          p.spikeHit(SPIKE_BASE_DAMAGE + SPIKE_DAMAGE_STEP * this.spikeStreak);
          if (p.vitals.hp < hp || p.dead) {
            this.spikeStreak++;
            this.lastSpikeAt = now;
          }
        }
        return;
      }
    }
    if (p.onGround && !this.room.level.hazards.some((h) => b.right > h.x && b.left < h.x + h.w && b.bottom + 2 > h.y && b.top < h.y + h.h)) p.markSafeSpot();
  }

  /** O chefe desta fase já foi vencido (não volta ao morrer/recarregar) */
  get bossDone() {
    return this.state.taken.includes('boss');
  }

  /** Chefe morreu: abre os portões da arena e guarda a vitória */
  bossDefeated() {
    if (!this.state.taken.includes('boss')) this.state.taken.push('boss');
    for (const gate of this.gates.values()) if (gate.boss) this.openGate(gate.id);
  }

  private openGate(id: string) {
    const gate = this.gates.get(id);
    if (!gate || gate.opened) return;
    gate.open();
    if (!this.state.opened.includes(id)) this.state.opened.push(id);
  }

  /** Ato 2: água (física do Player), correntes (empurram; a investida atravessa) e coral (a investida quebra) */
  private updateWater(delta: number) {
    const p = this.player;
    const b = p.body;
    const { currents } = this.room.level;
    this.water.update(delta);
    if (!currents.length && !this.corals.length) return;
    const inside = (a: Area, x: number, y: number) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
    if (!p.dashing) {
      const k = Math.min(1, (CURRENT_PULL * delta) / 1000);
      for (const c of currents) {
        if (!inside(c, b.center.x, b.center.y)) continue;
        if (c.vx) b.velocity.x += (c.vx - b.velocity.x) * k;
        if (c.vy) b.velocity.y += (c.vy - b.velocity.y) * k;
      }
      return;
    }
    // Investida encostando no coral: quebra a parede inteira
    const reach = 8;
    for (let i = this.corals.length - 1; i >= 0; i--) {
      const { area, images } = this.corals[i];
      if (b.right + reach < area.x || b.left - reach > area.x + area.w || b.bottom < area.y || b.top > area.y + area.h) continue;
      const ground = this.room.ground;
      for (let ty = Math.floor(area.y / TS); ty < Math.ceil((area.y + area.h) / TS); ty++)
        for (let tx = Math.floor(area.x / TS); tx < Math.ceil((area.x + area.w) / TS); tx++) {
          if (!ground.getTileAt(tx, ty)) continue;
          ground.removeTileAt(tx, ty);
          this.state.broken.push(`${tx},${ty}`);
          this.fx.burst(tx * TS + TS / 2, ty * TS + TS / 2, CORAL_COLOR);
        }
      images.forEach((im) => im.destroy());
      this.corals.splice(i, 1);
      sfx.crumble();
      this.scene.cameras.main.shake(200, 0.006);
    }
  }

  private breakCracked(x: number, y: number, radius: number) {
    const ground = this.room.ground;
    const tiles = ground.getTilesWithinShape(new Phaser.Geom.Circle(x, y, radius)).filter((t) => t.index === TILE.CRACKED);
    if (!tiles.length) return;
    for (const t of tiles) {
      ground.removeTileAt(t.x, t.y);
      this.state.broken.push(`${t.x},${t.y}`);
      this.crackedGlows.get(`${t.x},${t.y}`)?.destroy();
      this.fx.burst(t.getCenterX(), t.getCenterY(), CRACKED_COLOR);
    }
    this.hooks.scenery?.rockChanged();
    sfx.crumble();
    this.scene.cameras.main.shake(250, 0.006);
  }

  private rememberArsenal() {
    const arsenal: Record<string, number> = {};
    for (const w of this.player.arsenal.list()) arsenal[w.id] = w.ammo;
    this.scene.registry.set('arsenal', arsenal);
  }
}
