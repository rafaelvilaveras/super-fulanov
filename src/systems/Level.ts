import Phaser from 'phaser';
import type { Combat } from '../combat/Combat';
import { TILE, tileFrame, tileSheet } from '../data/tiles';
import { TILE_SIZE as TS } from '../config';
import { swapHint } from '../controls/words';
import { ARM_HINTS } from '../data/arm';
import { BLADES } from '../data/blades';
import { WEAPON_PHASE } from '../data/campaign';
import { actOf } from '../data/rooms';
import { inAct, isArm, isBlade, weaponName, WEAPONS, type WeaponId } from '../data/weapons';
import { applyWeaponLevels } from './State';
import { addCrackedGlow, addPool, addSecretVeil, addSpikes, addTorch, Charge, FAKE_WALL_DEPTH, Gate, isPool, liftSecretVeil, JumpPad, KEY_COLORS, KeyPickup, Lever, Rune, WeaponPickup } from '../entities/LevelProps';
import type { Player } from '../entities/Player';
import { HUD_PHASE, type HudPhase } from '../ui/hud';
import { TOAST } from '../ui/Toasts';
import { inKey, play, sting } from './Audio';
import type { Fx } from './Fx';
import type { Area, Room } from './Rooms';
import type { LevelSave } from './Save';
import { Water, type WaterScenery } from './Water';

/** O que a cena faz quando o nível pede */
export interface LevelHooks {
  /** Chegou à saída (`to` = próxima fase) */
  exit(to: string): void;
  /** Entrou na arena do chefe: acordar o chefe */
  bossStart(arena: Area): void;
  /** Alavanca/olho rúnico abriu algo em (x, y): mostrar o lugar e chamar `open` quando a câmera chegar */
  reveal(x: number, y: number, open: () => void): void;
  /** Fase com cenário desenhado: são dele a rocha que tapa os segredos, as paredes falsas e as que se quebram */
  scenery?: {
    /** Segredo em `at` ("x,y") achado agora (ou antes: `instant`) */
    unveil(at: string, instant?: boolean): void;
    /** Portão aberto agora (ou antes): o que acende com ele */
    kindle(group: string): void;
    /** Paredes que caíram (agora ou num save): blocos "x,y" em tiles */
    crumble(cells: string[]): void;
    water: WaterScenery;
  };
}

/** Tiles cobertos por uma área em px */
function tilesIn({ x, y, w, h }: Area) {
  const tiles: [number, number][] = [];
  for (let ty = Math.floor(y / TS); ty < Math.ceil((y + h) / TS); ty++) for (let tx = Math.floor(x / TS); tx < Math.ceil((x + w) / TS); tx++) tiles.push([tx, ty]);
  return tiles;
}

/** Parede rachada com carga de pólvora: os blocos em que a carga está (`core`) e os da parede inteira ("x,y" em tiles) */
interface ChargedWall {
  charge: Charge;
  core: string[];
  wall: string[];
}
const cellOf = (t: { x: number; y: number }) => `${t.x},${t.y}`;
/** A parede rachada inteira de que estes tiles fazem parte */
function wallAround(ground: Phaser.Tilemaps.TilemapLayer, from: [number, number][]) {
  const wall = new Map<string, [number, number]>();
  for (const queue = [...from]; queue.length; ) {
    const [tx, ty] = queue.pop()!;
    if (wall.has(`${tx},${ty}`) || ground.getTileAt(tx, ty)?.index !== TILE.CRACKED) continue;
    wall.set(`${tx},${ty}`, [tx, ty]);
    queue.push([tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]);
  }
  return [...wall.keys()];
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
/** Carga de pólvora: raio (px) do que ela leva na hora, e quanto espera cada fileira de blocos depois dele (ms) */
const CHARGE_BLAST = 84;
const CRUMBLE_MS = 90;
/** Ato 2: cor dos estilhaços de coral, da água e das correntes */
const CORAL_COLOR = 0xc8604e;
/** Quão rápido a corrente puxa a velocidade do jogador para a dela (por segundo) */
const CURRENT_PULL = 5;
/** Nas correntes que esperam uma comporta (`until`) a investida também é segurada: sobra esta fração dela */
const DASH_DRAG = 0.35;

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

/** Estatísticas da fase para os resultados (PassageScene) */
export interface LevelStats {
  timeMs: number;
  kills: number;
  enemies: number;
  secrets: number;
  totalSecrets: number;
  /** As armas que os 100% desta fase deixam mais fortes (vazio: nenhuma) */
  prize: string;
}

/** Armas pegas na campanha, dos dois atos: { id → munição } (ignora as que não existem mais, de saves antigos) */
export const campaignArsenal = (registry: Phaser.Data.DataManager) =>
  Object.fromEntries(
    Object.entries((registry.get('arsenal') as Record<string, number | null> | undefined) ?? {}).filter(([id]) => id in WEAPONS),
  );

/** O que a arma recém-achada faz, no aviso; a primeira de todas ainda não tem com que trocar */
const hintOf = (id: WeaponId, first: boolean) =>
  isArm(id) ? ARM_HINTS[id] : isBlade(id) ? BLADES[id].hint : first ? '{mira}; a munição não acaba' : swapHint(WEAPONS[id].slot);

/** Monta e opera as mecânicas de nível de uma sala (campanha). */
export class Level {
  private gates = new Map<string, Gate>();
  /** Pulso vermelho de cada bloco de parede rachada ainda de pé ("x,y" do tile) */
  private crackedGlows = new Map<string, Phaser.GameObjects.Rectangle>();
  /** As que ainda têm a carga por estourar */
  private charged: ChargedWall[] = [];
  private state: LevelSave;
  /** Já pego nesta fase (fica no save): pacotes de munição dos segredos */
  isTaken(id: string) {
    return this.state.taken.includes(id);
  }
  markTaken(id: string) {
    if (!this.isTaken(id)) this.state.taken.push(id);
  }
  /** Piso em que algo que caia de (x, y) pode parar, até 300 px abaixo (null: nenhum, ou lava, espinhos, abismo) */
  landing(x: number, y: number) {
    const { ground, level } = this.room;
    const size = ground.tilemap.tileHeight;
    for (let fy = y; fy < y + 300; fy += size) {
      const tile = ground.getTileAtWorldXY(x, fy);
      if (level.hazards.some((h) => x >= h.x && x <= h.x + h.w && fy >= h.y && fy <= h.y + h.h) || tile?.index === TILE.SPIKES) return null;
      if (tile?.collides && fy > y) return tile.pixelY;
    }
    return null;
  }
  /** Paredes de coral de pé (a investida quebra): área, blocos e, sem cenário desenhado, o desenho deles */
  private corals: { area: Area; tiles: [number, number][]; images: Phaser.GameObjects.Image[] }[] = [];
  /** Correntes que ainda correm; `calm` apaga os riscos */
  private currents: (Area & { vx: number; vy: number; until: string; calm: () => void })[] = [];
  private water!: Water;
  /** Desenho dos espinhos: na luz por pixel, entram por último (na frente dos personagens) */
  readonly spikes: Phaser.GameObjects.Image[] = [];
  /** Golpes seguidos dos espinhos (o dano cresce com eles) */
  private spikeStreak = 0;
  private lastSpikeAt = -Infinity;
  /** Aumenta quando o caminho muda (portão, parede, coral, segredo achado): os monstros refazem as rotas */
  revision = 0;

  constructor(
    private scene: Phaser.Scene,
    private room: Room,
    private roomKey: string,
    private player: Player,
    private combat: Combat,
    private fx: Fx,
    private hooks: LevelHooks,
  ) {
    const { level, ground } = room;
    const st = (this.state = levelState(scene.registry, roomKey));
    scene.registry.set(HUD_PHASE, { room: roomKey, stats: () => this.stats(), keys: () => st.keys } satisfies HudPhase);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.registry.set(HUD_PHASE, null));
    const physics = scene.physics;

    for (const t of level.torches) addTorch(scene, t.x, t.y);

    // Paredes já quebradas continuam quebradas (menos as que não existem mais: a planta mudou desde o save)
    const { scenery } = hooks;
    const coral = new Set(level.corals.flatMap((area) => tilesIn(area).map(String)));
    const walls = level.charges.map((area) => ({ area, core: tilesIn(area).map(String), wall: wallAround(ground, tilesIn(area)) }));
    // Quem quebrou só o meio, antes de haver cargas: o resto da parede cai também
    for (const { core, wall } of walls) if (core.some((cell) => st.broken.includes(cell))) st.broken = [...new Set([...st.broken, ...wall])];
    st.broken = st.broken.filter((cell) => {
      const [tx, ty] = cell.split(',').map(Number);
      const there = coral.has(cell) || ground.getTileAt(tx, ty)?.index === TILE.CRACKED;
      if (there) ground.removeTileAt(tx, ty);
      return there;
    });
    if (st.broken.length) scenery?.crumble(st.broken);
    const act = actOf(roomKey);
    ground.forEachTile((t) => {
      // As que ainda estão de pé pulsam em vermelho (quebram com explosão); no cenário desenhado, quem brilha são as fendas
      if (t.index === TILE.CRACKED && !scenery) this.crackedGlows.set(`${t.x},${t.y}`, addCrackedGlow(scene, t.getCenterX(), t.getCenterY(), t.width));
      if (t.index === TILE.SPIKES) this.spikes.push(addSpikes(scene, t, act));
    });
    for (const { area, core, wall } of walls) {
      if (core.some((cell) => st.broken.includes(cell))) continue;
      const it = { charge: new Charge(scene, area), core, wall };
      this.charged.push(it);
      combat.targets.add(it.charge);
      it.charge.once('blow', () => this.blow(it));
    }

    // Portões: bloqueiam até abrir; com chave, abrem ao encostar com ela
    for (const g of level.gates) {
      const gate = new Gate(scene, g, g.id, g.key, g.boss);
      this.gates.set(g.id, gate);
      // Portão de entrada da arena começa aberto; chefe já vencido: tudo aberto
      if (st.opened.includes(g.id) || (g.boss === 'entry' && !this.bossDone) || (g.boss && this.bossDone)) gate.open(true);
      physics.add.collider(player, gate, () => {
        if (gate.key && st.keys.includes(gate.key)) this.openGate(gate.id);
        else gate.rattle();
      });
      gate.on('moved', () => this.revision++);
    }

    // Alavancas e runas: acionam ao levar tiro (são alvos do combate); a alavanca também ao encostar
    const triggers = [
      ...level.levers.map((l) => new Lever(scene, l.x, l.y, l.target)),
      ...level.runes.map((r) => new Rune(scene, r.x, r.y, r.target, player)),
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
            scene.time.delayedCall(250, () =>
              this.hooks.reveal(at.x, at.y, () => {
                this.water.sluice(target);
                this.currents.filter((c) => c.until === target).forEach((c) => c.calm());
                this.currents = this.currents.filter((c) => c.until !== target);
              }),
            );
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
      const item = new KeyPickup(scene, k.x, k.y, k.color);
      physics.add.overlap(player, item, () => {
        if (!item.body.enable) return;
        item.collect();
        st.taken.push(id);
        st.keys.push(k.color);
        play('key');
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
        const first = !player.arsenal.list().length;
        player.arsenal.give(weapon);
        player.arsenal.select(weapon);
        this.rememberArsenal();
        play('item.weapon');
        sting('weapon');
        scene.game.events.emit(TOAST, WEAPONS[weapon].name.toUpperCase(), hintOf(weapon, first));
      });
    }
    player.arsenal.on('change', () => this.rememberArsenal());

    // Jump pads
    for (const p of level.jumppads) {
      const pad = new JumpPad(scene, p, p.vx, p.vy);
      physics.add.overlap(player, pad, () => {
        if (!pad.ready(scene.time.now)) return;
        player.launch(pad.vx, pad.vy);
        play(act === 2 ? 'pad.wet' : 'pad.dry', pad);
        fx.dust(player.x, player.y, 8);
      });
    }

    // Perigos: abismo, lava e ácido matam na hora
    for (const h of level.hazards) {
      if (isPool(h.kind)) addPool(scene, fx, h.kind, h);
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

    // Paredes falsas: o tile sai da camada (sem colisão) e é redesenhado na frente dos personagens (no cenário desenhado,
    // quem as cobre é a rocha que tapa o segredo)
    const fakes: { image: Phaser.GameObjects.Image; tx: number; ty: number }[] = [];
    for (const [tx, ty] of level.fakeWalls.flatMap(tilesIn)) {
      const t = ground.getTileAt(tx, ty);
      if (!t) continue;
      if (!scenery) fakes.push({ image: scene.add.image(t.getCenterX(), t.getCenterY(), tileSheet(), tileFrame(t.index)).setDepth(FAKE_WALL_DEPTH), tx, ty });
      ground.removeTileAt(tx, ty);
    }

    // Ato 2: paredes de coral (sólidas até a investida quebrar; quebradas ficam em st.broken como as rachadas)
    for (const area of level.corals) {
      const tiles = tilesIn(area).filter(([tx, ty]) => ground.getTileAt(tx, ty));
      if (!tiles.length) continue;
      const images = scenery ? [] : tiles.map(([tx, ty]) => scene.add.image((tx + 0.5) * TS, (ty + 0.5) * TS, 'coral-wall').setDepth(-9).setFlipX((tx + ty) % 2 === 1));
      for (const [tx, ty] of tiles) ground.getTileAt(tx, ty).setVisible(false);
      this.corals.push({ area, tiles, images });
    }
    // Água: corpos com superfície móvel, fôlego e respiradouros (systems/Water.ts)
    this.water = new Water(scene, player, combat, fx, ground, level.waters, level.vents, level.triggers, st.opened, scenery?.water);
    // Correntes: riscos claros correndo no sentido da corrente
    this.currents = level.currents.filter((c) => !st.opened.includes(c.until)).map((c) => ({ ...c, calm: fx.stream(c, 'tide') }));

    // Segredos: câmaras no breu, com só um fio de poeira na entrada; contam na tela de fim de fase
    for (const id of st.opened) scenery?.kindle(id);
    const known = level.secrets.map((sec) => `${sec.x},${sec.y}`);
    st.secrets = st.secrets.filter((id) => known.includes(id)); // a planta mudou desde o save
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
        this.revision++;
        if (veil) liftSecretVeil(scene, veil);
        scenery?.unveil(id);
        hint?.();
        reveal();
        play('secret', null, { pitch: inKey() });
        sting('secret');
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
    return this.fx.leak(x, y, cells[0].dx, cells[0].dy);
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
    applyWeaponLevels(this.scene.registry, this.player.arsenal);
    play('item.relic');
    this.scene.game.events.emit(TOAST, 'FASE 100%', this.prize || 'Tudo encontrado');
  }
  /** Nomes das armas desta fase, no nível de agora */
  private get prize() {
    const weapons = (Object.keys(WEAPON_PHASE) as WeaponId[]).filter((id) => WEAPON_PHASE[id] === this.roomKey);
    return weapons.map((id) => weaponName(id, this.player.arsenal.levelOf(id))).join(' e ');
  }

  /** Portões ainda fechados, para o mapa: área (px) e cor da chave que os abre */
  get barriers() {
    return [...this.gates.values()].filter((g) => !g.opened).map((g) => ({ x: g.x - g.width / 2, y: g.y - g.height / 2, w: g.width, h: g.height, key: g.key }));
  }

  /** O que os monstros precisam saber e a planta não diz: portões fechados, onde se morre e os segredos ainda não achados */
  get obstacles() {
    const { secrets, fakeWalls, hazards } = this.room.level;
    const hidden = secrets.filter((s) => !this.state.secrets.includes(`${s.x},${s.y}`));
    // A parede falsa de um segredo não achado também: um monstro que a atravessasse o entregaria
    const guards = (w: Area) => hidden.some((s) => w.x < s.x + s.w + TS && w.x + w.w > s.x - TS && w.y < s.y + s.h + TS && w.y + w.h > s.y - TS);
    return { barriers: this.barriers, deadly: hazards as Area[], hidden: [...hidden, ...fakeWalls.filter(guards)] };
  }

  wet(x: number, y: number) {
    return this.water.any(x, y);
  }

  stats(): LevelStats {
    return {
      timeMs: this.state.timeMs,
      kills: this.uniqueKills,
      enemies: this.room.enemies.length,
      secrets: this.state.secrets.length,
      totalSecrets: this.room.level.secrets.length,
      prize: this.prize,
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
            play('spikes', p);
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

  /** Fim do jogo: o chefe e os portões da arena voltam ao que eram, para quem continuar poder lutar de novo */
  rearmBoss() {
    const { state } = this;
    state.taken = state.taken.filter((id) => id !== 'boss');
    state.opened = state.opened.filter((id) => !this.gates.get(id)?.boss);
  }

  private openGate(id: string) {
    const gate = this.gates.get(id);
    if (!gate || gate.opened) return;
    gate.open();
    if (!this.state.opened.includes(id)) this.state.opened.push(id);
    this.hooks.scenery?.kindle(id);
  }

  /** Ato 2: água (física do Player), correntes (empurram; a investida atravessa) e coral (a investida quebra) */
  private updateWater(delta: number) {
    const p = this.player;
    const b = p.body;
    const { currents } = this;
    this.water.update(delta);
    if (!currents.length && !this.corals.length) return;
    const inside = (a: Area, x: number, y: number) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
    const k = Math.min(1, (CURRENT_PULL * delta) / 1000);
    for (const c of currents) {
      if (!inside(c, b.center.x, b.center.y)) continue;
      if (p.dashing) {
        if (c.until) b.velocity.x *= DASH_DRAG;
        continue;
      }
      if (c.vx) b.velocity.x += (c.vx - b.velocity.x) * k;
      if (c.vy) b.velocity.y += (c.vy - b.velocity.y) * k;
    }
    if (!p.dashing) return;
    // Investida encostando no coral: quebra a parede inteira
    const reach = 8;
    for (let i = this.corals.length - 1; i >= 0; i--) {
      const { area, tiles, images } = this.corals[i];
      if (b.right + reach < area.x || b.left - reach > area.x + area.w || b.bottom < area.y || b.top > area.y + area.h) continue;
      for (const [tx, ty] of tiles) {
        this.room.ground.removeTileAt(tx, ty);
        this.fx.burst((tx + 0.5) * TS, (ty + 0.5) * TS, CORAL_COLOR);
      }
      this.state.broken.push(...tiles.map(String));
      this.revision++;
      this.hooks.scenery?.crumble(tiles.map(String));
      images.forEach((im) => im.destroy());
      this.corals.splice(i, 1);
      const at = { x: area.x + area.w / 2, y: area.y + area.h / 2 };
      play('shatter', at);
      play('collapse', at, { vol: 0.7 });
      this.scene.cameras.main.shake(200, 0.006);
    }
  }

  /** Explosão em (x, y): caem os blocos rachados que ela alcança; se alcança a carga de pólvora, a parede inteira */
  private breakCracked(x: number, y: number, radius: number) {
    const cells = this.room.ground
      .getTilesWithinShape(new Phaser.Geom.Circle(x, y, radius))
      .filter((t) => t.index === TILE.CRACKED)
      .map(cellOf);
    for (const it of [...this.charged]) if (it.core.some((cell) => cells.includes(cell))) this.blow(it);
    this.fell(cells);
  }

  /** A carga estoura e leva a parede inteira, do meio para as pontas. Não fere ninguém: quem está sem granadas atira de perto */
  private blow(it: ChargedWall) {
    if (!this.charged.includes(it)) return;
    const { charge, wall } = it;
    this.charged = this.charged.filter((other) => other !== it);
    this.combat.targets.delete(charge);
    charge.spend();
    const { x, y } = charge;
    this.combat.show({ k: 'boom', x, y, r: CHARGE_BLAST, h: 'fire' });
    // Como qualquer explosão: quebra os objetos em volta e os monstros ouvem
    this.combat.emit('explode', x, y, CHARGE_BLAST);
    const rows = new Map<number, string[]>();
    for (const cell of wall.filter((c) => !this.state.broken.includes(c))) {
      const [tx, ty] = cell.split(',').map(Number);
      const row = Math.ceil(Math.max(0, Math.hypot((tx + 0.5) * TS - x, (ty + 0.5) * TS - y) - CHARGE_BLAST) / TS);
      rows.set(row, [...(rows.get(row) ?? []), cell]);
    }
    for (const [row, cells] of rows) this.scene.time.delayedCall(row * CRUMBLE_MS, () => this.fell(cells));
    // Já contam como caídos: o save não espera a poeira
    this.state.broken.push(...[...rows.values()].flat());
  }

  /** Derruba estes blocos ("x,y") da parede rachada, os que ainda estiverem de pé */
  private fell(cells: string[]) {
    const { ground } = this.room;
    const tiles = cells.map((cell) => ground.getTileAt(...(cell.split(',').map(Number) as [number, number]))).filter((t) => t?.index === TILE.CRACKED);
    if (!tiles.length) return;
    for (const t of tiles) {
      ground.removeTileAt(t.x, t.y);
      this.crackedGlows.get(cellOf(t))?.destroy();
      this.fx.burst(t.getCenterX(), t.getCenterY(), CRACKED_COLOR);
    }
    const gone = tiles.map(cellOf);
    this.state.broken.push(...gone.filter((cell) => !this.state.broken.includes(cell)));
    this.revision++;
    this.hooks.scenery?.crumble(gone);
    play('collapse', { x: tiles[0].getCenterX(), y: tiles[0].getCenterY() });
    this.scene.cameras.main.shake(250, 0.006);
  }

  /** As do outro ato continuam guardadas: FASES volta a ele com elas */
  private rememberArsenal() {
    const { registry } = this.scene;
    const act = actOf(this.roomKey);
    const kept = Object.entries(campaignArsenal(registry)).filter(([id]) => !inAct(id as WeaponId, act));
    const now = this.player.arsenal.list().map((w) => [w.id, w.ammo]);
    registry.set('arsenal', Object.fromEntries([...kept, ...now]));
  }
}
