import Phaser from 'phaser';
import type { Combat } from '../combat/Combat';
import { TILE } from '../data/tiles';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { addLava, addTorch, Gate, JumpPad, KEY_COLORS, KeyPickup, Lever, Rune, WeaponPickup } from '../entities/LevelProps';
import type { Player } from '../entities/Player';
import { TOAST } from '../scenes/UIScene';
import { sfx } from './Audio';
import type { Fx } from './Fx';
import type { Area, Room } from './Rooms';
import type { LevelSave } from './Save';

/** O que a cena faz quando o nível pede */
export interface LevelHooks {
  /** Chegou à saída (`to` = próxima fase) */
  exit(to: string): void;
  /** Entrou na arena do chefe: acordar o chefe */
  bossStart(arena: Area): void;
  /** Alavanca/olho rúnico abriu algo em (x, y): mostrar o lugar e chamar `open` quando a câmera chegar */
  reveal(x: number, y: number, open: () => void): void;
}

const SPIKE_DAMAGE = 25;
const CRACKED_COLOR = 0x6e3a28;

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
  private state: LevelSave;

  constructor(
    private scene: Phaser.Scene,
    private room: Room,
    roomKey: string,
    private player: Player,
    combat: Combat,
    private fx: Fx,
    private hooks: LevelHooks,
  ) {
    const { level, ground } = room;
    const st = (this.state = levelState(scene.registry, roomKey));
    const physics = scene.physics;

    for (const t of level.torches) addTorch(scene, t.x, t.y);

    // Paredes rachadas já quebradas continuam quebradas
    for (const cell of st.broken) {
      const [tx, ty] = cell.split(',').map(Number);
      ground.removeTileAt(tx, ty);
    }

    // Portões: bloqueiam até abrir; com chave, abrem ao encostar com ela
    for (const g of level.gates) {
      const gate = new Gate(scene, g, g.id, g.key, g.boss);
      this.gates.set(g.id, gate);
      // Portão de entrada da arena começa aberto; chefe já vencido: tudo aberto
      if (st.opened.includes(g.id) || (g.boss === 'entry' && !this.bossDone) || (g.boss && this.bossDone)) gate.open(true);
      physics.add.collider(player, gate, () => {
        if (gate.key && st.keys.includes(gate.key)) this.openGate(gate.id);
      });
    }

    // Alavancas e runas: acionam ao levar tiro (são alvos do combate); a alavanca também ao encostar
    const triggers = [
      ...level.levers.map((l) => new Lever(scene, l.x, l.y, l.target)),
      ...level.runes.map((r) => new Rune(scene, r.x, r.y, r.target)),
    ];
    for (const t of triggers) {
      if (st.opened.includes(t.target)) {
        t.used = true;
        t.setFrame(1);
      } else {
        combat.targets.add(t);
        t.once('activate', (target: string) => {
          combat.targets.delete(t);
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
      const item = new KeyPickup(scene, k.x, k.y, k.color);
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
      const pad = new JumpPad(scene, p, p.vx, p.vy);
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

    // Segredos: áreas escondidas que contam na tela de fim de fase
    for (const sec of level.secrets) {
      const id = `${sec.x},${sec.y}`;
      if (st.secrets.includes(id)) continue;
      const zone = scene.add.zone(sec.x + sec.w / 2, sec.y + sec.h / 2, sec.w, sec.h);
      physics.add.existing(zone, true);
      physics.add.overlap(player, zone, () => {
        if (st.secrets.includes(id)) return;
        st.secrets.push(id);
        sfx.rune();
        scene.game.events.emit(TOAST, 'SEGREDO ENCONTRADO', `${st.secrets.length} de ${level.secrets.length}`);
      });
    }

    // Explosões quebram paredes rachadas no raio
    const onExplode = (x: number, y: number, radius: number) => this.breakCracked(x, y, radius);
    combat.on('explode', onExplode);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => combat.off('explode', onExplode));
  }

  /** Inimigos (e outros grupos) também esbarram nos portões fechados */
  blockWith(group: Phaser.Physics.Arcade.Group) {
    for (const gate of this.gates.values()) this.scene.physics.add.collider(group, gate);
  }

  /** Monstro morto conta para a tela de fim de fase */
  addKill() {
    this.state.kills++;
  }

  stats(): LevelStats {
    return {
      timeMs: this.state.timeMs,
      kills: this.state.kills,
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
    const y = b.bottom - 4;
    for (const x of [b.left + 2, b.center.x, b.right - 2]) {
      if (this.room.ground.getTileAtWorldXY(x, y)?.index === TILE.SPIKES) {
        p.spikeHit(SPIKE_DAMAGE);
        return;
      }
    }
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

  private breakCracked(x: number, y: number, radius: number) {
    const ground = this.room.ground;
    const tiles = ground.getTilesWithinShape(new Phaser.Geom.Circle(x, y, radius)).filter((t) => t.index === TILE.CRACKED);
    if (!tiles.length) return;
    for (const t of tiles) {
      ground.removeTileAt(t.x, t.y);
      this.state.broken.push(`${t.x},${t.y}`);
      this.fx.burst(t.getCenterX(), t.getCenterY(), CRACKED_COLOR);
    }
    sfx.crumble();
    this.scene.cameras.main.shake(250, 0.006);
  }

  private rememberArsenal() {
    const arsenal: Record<string, number> = {};
    for (const w of this.player.arsenal.list()) arsenal[w.id] = w.ammo;
    this.scene.registry.set('arsenal', arsenal);
  }
}
