import Phaser from 'phaser';
import { fighterKey, SKINS } from '../art/sprites';
import { loadProfile } from '../systems/Profile';
import { clearLine, Combat } from '../combat/Combat';
import { combatQuarry, type Quarry } from '../controls/marksman';
import type { Hit, Target } from '../combat/types';
import { VisualRenderer, type Visual } from '../combat/visuals';
import { ARENA_ZOOM } from '../config';
import { ITEMS, POWERS } from '../data/items';
import { arenaKey, mapName } from '../data/rooms';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { Dummy } from '../entities/Dummy';
import { addTorch, JumpPad } from '../entities/LevelProps';
import type { Missile } from '../entities/Missile';
import { ProjectileLook } from '../entities/projectileLook';
import { applyItem, itemName, itemSound, Pickup } from '../entities/Pickup';
import { Player } from '../entities/Player';
import { RemotePlayer } from '../entities/RemotePlayer';
import { getNet, type NetClient, type NetHost } from '../net/Peer';
import {
  FRAG_LIMIT,
  packInput,
  PF,
  POWER_IDS,
  SNAP_RATE,
  TIME_LIMIT_S,
  unpackInput,
  WEAPON_IDS,
  type ClientMsg,
  type HostMsg,
  type LobbyPlayer,
  type NetEvent,
  type PackedPlayer,
  type PlayerId,
  type ScoreRow,
  type Snapshot,
} from '../net/protocol';
import { airOf } from '../systems/Ambience';
import { play, prepare, setMood, startMusic } from '../systems/Audio';
import { wireBody } from '../systems/BodySounds';
import { Fx } from '../systems/Fx';
import { Input, NO_INPUT, type InputState } from '../systems/Input';
import { wireJuice } from '../systems/Juice';
import { DARKNESS, type Lights } from '../systems/Lighting';
import { Minimap, type MapDot } from '../systems/Minimap';
import { loadPlace, Place } from '../systems/Place';
import { fadeInRoom, type Area } from '../systems/Rooms';
import { arenaGuns, sceneSounds } from '../systems/SoundCast';
import { setupMouseAim, setupPause } from '../ui/arenaControls';
import { bindHud, FEED, type FeedLine, HUD_MATCH, type HudMatch } from '../ui/hud';
import { backToTitle } from './PauseScene';
import type { ScoreData } from './ScoreScene';
import { HIT_MARK } from '../ui/Crosshair';
import { TOAST } from '../ui/Toasts';

/** Todo mundo nasce com a Metralhadora (100 balas, na mão) e a Pistola de reserva */
const START_WEAPONS: WeaponId[] = ['mg', 'pistol'];
/** Nasce com 125 de vida, que cai até 100 */
const SPAWN_HP = 125;
const RESPAWN_MS = 2000;

/** Modo solo: só eu, com o modelo e a cor do perfil */
function soloRoster(): LobbyPlayer[] {
  const { skin, model } = loadProfile();
  return [{ id: 'h', name: 'Você', skin, model }];
}
/** Proteção ao renascer (acaba antes se atirar) */
const PROTECT_MS = 1500;
/** Modo solo: alvos parados espalhados pelos pontos de nascimento */
const SOLO_DUMMIES = 4;
const FALL_CREDIT_MS = 4000;
/** A música luta por este tempo (ms) depois de cada tiro; sem tiros, só espreita */
const STRIFE_MS = 7000;
/** Cliente: erro da previsão (px) acima do qual corrige de uma vez / aos poucos (abaixo disso ignora) */
const SNAP_DIST = 96;
const NUDGE_DIST = 4;
/** Fração do erro corrigida a cada snapshot (suave: a câmera não sacode) */
const NUDGE = 0.3;
const HISTORY = 240;

type Mode = 'solo' | 'host' | 'client';

const r = Math.round;

/**
 * Arena PvP.
 * - solo: jogador + alvos parados
 * - host: simula tudo (física, dano, itens, placar) e manda snapshots aos clientes
 * - client: prevê o próprio movimento e desenha o resto a partir dos snapshots
 */
export class ArenaScene extends Phaser.Scene {
  private mode: Mode = 'solo';
  private host: NetHost | null = null;
  private client: NetClient | null = null;
  private myId: PlayerId = 'h';
  private roster: LobbyPlayer[] = [];

  private me!: Player;
  /** solo/host: todos os jogadores simulados; cliente: só o local */
  private players = new Map<PlayerId, Player>();
  /** cliente: os outros jogadores */
  private remotes = new Map<PlayerId, RemotePlayer>();
  /** host: último input recebido de cada cliente */
  private inputs = new Map<PlayerId, InputState>();
  /** host: último input recebido (sequência) de cada cliente */
  private acks = new Map<PlayerId, number>();
  /** cliente: sequência do input e onde a previsão deixou o jogador depois de cada um */
  private inputSeq = 0;
  private history: { seq: number; x: number; y: number }[] = [];
  private scores = new Map<PlayerId, ScoreRow>();

  private combat: Combat | null = null;
  private visuals!: VisualRenderer;
  private fx!: Fx;
  private controls!: Input;
  private pickups: Pickup[] = [];
  private spawnPoints: Phaser.Math.Vector2[] = [];
  private ground!: Phaser.Tilemaps.TilemapLayer;
  private minimap!: Minimap;
  private lighting!: Lights;

  private timeLeft = 0;
  /** Quanto a música ainda luta depois do último tiro de alguém (ms) */
  private strife = 0;
  private snapTimer = 0;
  private outbox: NetEvent[] = [];
  private ended = false;
  /** cliente: projéteis desenhados a partir do snapshot */
  private ghostMissiles: { img: Phaser.GameObjects.Sprite; look: ProjectileLook; vx: number; vy: number; gravity: boolean }[] = [];
  private cleanup: (() => void)[] = [];
  /** Arena desta partida (chave do mapa) */
  private mapKey: string = arenaKey(null);
  private pads: JumpPad[] = [];
  private hazards: Phaser.GameObjects.Zone[] = [];
  /** Último a acertar cada jogador: queda no abismo dá o frag a ele (até FALL_CREDIT_MS depois) */
  private lastHit = new Map<Player, { by: Target | null; t: number }>();

  constructor() {
    super('Arena');
  }

  preload() {
    loadPlace(this, arenaKey((this.scene.settings.data as { map?: string }).map));
  }

  create(data: { mode?: Mode; map?: string }) {
    // A cena é reaproveitada entre partidas: zera tudo
    this.mode = data.mode ?? 'solo';
    this.mapKey = arenaKey(data.map);
    this.strife = 0;
    startMusic(this.mapKey, 'tense');
    this.lastHit = new Map();
    const net = this.mode === 'solo' ? null : getNet();
    if (this.mode !== 'solo' && !net) return backToTitle(this);
    this.host = net?.role === 'host' ? net : null;
    this.client = net?.role === 'client' ? net : null;
    this.myId = net?.myId ?? 'h';
    this.roster = net ? [...net.players] : soloRoster();
    this.players = new Map();
    this.remotes = new Map();
    this.inputs = new Map();
    this.acks = new Map();
    this.inputSeq = 0;
    this.history = [];
    this.scores = new Map(this.roster.map((p) => [p.id, { id: p.id, name: p.name, frags: 0, deaths: 0 }]));
    this.combat = null;
    this.timeLeft = TIME_LIMIT_S * 1000;
    this.snapTimer = 0;
    this.outbox = [];
    this.ended = false;
    this.ghostMissiles = [];
    this.cleanup = [];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup.forEach((fn) => fn()));

    const place = new Place(this, this.mapKey, DARKNESS.arena);
    const { room, lighting } = place;
    this.lighting = lighting;
    if (!place.backdrop) for (const t of room.level.torches) addTorch(this, t.x, t.y);
    this.pads = room.level.jumppads.map((p) => new JumpPad(this, p, p.vx, p.vy));
    this.hazards = room.level.hazards.map((h: Area) => {
      const zone = this.add.zone(h.x + h.w / 2, h.y + h.h / 2, h.w, h.h);
      this.physics.add.existing(zone, true);
      return zone;
    });
    const { map, ground } = room;
    this.ground = ground;
    this.spawnPoints = [...room.spawns].filter(([name]) => name.startsWith('dm')).map(([, p]) => p);
    this.fx = new Fx(this, ground);
    this.visuals = new VisualRenderer(this, this.fx, this.ground);
    // Quem é convidado só conhece os outros pelo que o anfitrião conta
    const others: Quarry = {
      foes: () => [...this.remotes.values()].filter((r) => r.onMap).map((r) => r.mark),
      things: () => [],
      clear: (...line) => clearLine(ground, ...line),
    };
    this.controls = new Input(this, this.mode === 'client' ? others : combatQuarry(() => this.combat!, () => this.me), true);
    this.pickups = room.items.filter((i) => ITEMS[i.id]).map((i) => new Pickup(this, i.x, i.y, i.id, { shiny: true }));
    this.minimap = new Minimap(this, this.mapKey);

    const swings = place.swing(this.fx);
    if (this.mode === 'client') this.setupClient();
    else this.setupSim(place);

    lighting.followPlayer(this.me);
    place.sky(this.fx);
    place.air(() => this.me.body.center);
    prepare([...arenaGuns(), ...(swings?.sounds ?? []), ...sceneSounds(1, [], airOf(this.mapKey)), 'frag']);
    bindHud(this, this.me, this.controls);
    wireJuice(this, this.combat, this.fx, this.me);
    this.registry.set(HUD_MATCH, null);
    this.pushMatchHud();

    setupMouseAim(this);
    setupPause(this, () => !this.ended, this.mode !== 'solo');

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main
      .setZoom(ARENA_ZOOM)
      .setBounds(0, 0, map.widthInPixels, map.heightInPixels)
      .startFollow(this.me, true, 0.15, 0.15)
      .setDeadzone(48, 32);
    fadeInRoom(this);
    const hint =
      this.mode === 'solo'
        ? 'Pegue armas, vida e armadura; os itens voltam com o tempo'
        : `Primeiro a ${FRAG_LIMIT} frags vence · {placar} mostra o placar`;
    this.time.delayedCall(300, () => this.game.events.emit(TOAST, mapName(this.mapKey), hint));
  }

  update(_time: number, delta: number) {
    if (this.ended) return;
    this.strife -= delta;
    setMood(this.strife > 0 ? 'war' : 'tense');
    // Com o menu aberto (no multiplayer o jogo não pausa), o jogador local fica parado
    const menuOpen = this.scene.isActive('Pause');
    const local = menuOpen ? this.controls.idle(this.me) : this.controls.read(this.me, delta);

    if (this.client) this.updateClient(local, delta);
    else this.updateSim(local, delta);
    this.minimap.update(delta, this.me, this.mapDots());
  }

  // =====================================================================
  // Simulação (solo e host)
  // =====================================================================

  private setupSim(place: Place) {
    const combat = new Combat(this, this.ground, this.fx);
    this.combat = combat;
    place.clutter(this.fx, combat, { everywhere: true });
    combat.on('visual', () => (this.strife = STRIFE_MS));

    if (this.mode === 'solo') {
      // Alvos antes do jogador, para ele não nascer em cima de um
      const spots = Phaser.Utils.Array.Shuffle([...this.spawnPoints]).slice(0, SOLO_DUMMIES);
      for (const p of spots) combat.targets.add(new Dummy(this, p.x, p.y));
    }

    for (const lp of this.roster) this.addPlayer(lp);
    this.me = this.players.get(this.myId)!;

    const host = this.host;
    if (!host) return;
    // Efeitos e acertos vão para os clientes
    combat.on('visual', (v: Visual) => this.outbox.push({ k: 'fx', v }));
    combat.on('hit', (target: Target, hit: Hit) => {
      const attacker = hit.attacker;
      if (attacker instanceof Player && attacker !== target && attacker !== this.me) {
        this.outbox.push({ k: 'hitmark', to: attacker.netId, head: hit.head });
      }
    });
    const onMsg = (id: PlayerId, msg: ClientMsg) => {
      if (msg.t !== 'in') return;
      this.latchInput(id, unpackInput(msg.s));
      this.acks.set(id, msg.s[5] ?? 0);
    };
    const onLeave = (id: PlayerId) => this.removePlayer(id);
    host.on('msg', onMsg);
    host.on('leave', onLeave);
    this.cleanup.push(() => {
      host.off('msg', onMsg);
      host.off('leave', onLeave);
    });
  }

  private addPlayer(lp: LobbyPlayer) {
    const spawn = this.pickSpawn(null);
    const player = new Player(this, spawn.x, spawn.y, this.combat, {
      maxHp: 100,
      hp: SPAWN_HP,
      weapons: START_WEAPONS,
      doubleJump: true,
      skin: fighterKey(lp.model, lp.skin),
    });
    player.netId = lp.id;
    this.players.set(lp.id, player);
    this.lighting.shade?.(...player.layers);
    this.combat!.targets.add(player);
    player.collideGround(this.ground);
    this.physics.add.overlap(player, this.pickups, (_p, item) => this.tryPickup(player, item as Pickup));
    player.on('died', (hit: Hit) => this.onDied(player, hit));
    // Os do jogador deste computador são ligados pelo wireJuice
    if (lp.id !== this.myId) wireBody(player, true);
    this.wireLevel(player, true);
    // Cliente: avisa o dano (som/tremida) e o empurrão, que a previsão dele não tem como saber
    player.on('hurt', (hit?: Hit) => {
      if (hit?.attacker) this.lastHit.set(player, { by: hit.attacker, t: this.time.now });
      if (this.host && lp.id !== this.myId) this.outbox.push({ k: 'hurt', to: lp.id, kx: r(hit?.kx ?? 0), ky: r(hit?.ky ?? 0) });
    });
  }

  /**
   * Jump pads (host e previsão do cliente) e abismo (só quem simula: no cliente a morte vem do host).
   * Morrer no abismo dá o frag a quem acertou a vítima nos últimos FALL_CREDIT_MS.
   */
  private wireLevel(player: Player, sim: boolean) {
    for (const pad of this.pads) {
      this.physics.add.overlap(player, pad, () => {
        if (player.dead || !pad.ready(this.time.now)) return;
        player.launch(pad.vx, pad.vy);
        play('pad.dry', pad);
      });
    }
    if (!sim) return;
    for (const zone of this.hazards) {
      this.physics.add.overlap(player, zone, () => {
        if (player.dead) return;
        const last = this.lastHit.get(player);
        const credit = last && this.time.now - last.t <= FALL_CREDIT_MS && last.by !== player ? last.by : null;
        player.fallDeath(credit);
      });
    }
  }

  private removePlayer(id: PlayerId) {
    const player = this.players.get(id);
    if (!player) return;
    this.combat?.targets.delete(player);
    player.destroy();
    this.players.delete(id);
    this.inputs.delete(id);
    this.game.events.emit(FEED, `${this.nameOf(id)} saiu`);
    this.scores.delete(id);
    this.outbox.push({ k: 'left', id });
    this.pushMatchHud();
  }

  /** Junta inputs que chegam entre dois frames sem perder os "apertou agora". */
  private latchInput(id: PlayerId, s: InputState) {
    const prev = this.inputs.get(id);
    if (prev) {
      s.jumpPressed ||= prev.jumpPressed;
      if (s.weaponSlot < 0) s.weaponSlot = prev.weaponSlot;
      if (!s.weaponCycle) s.weaponCycle = prev.weaponCycle;
    }
    this.inputs.set(id, s);
  }

  private updateSim(local: InputState, delta: number) {
    for (const [id, player] of this.players) {
      if (id === this.myId) {
        player.update(local, delta);
        continue;
      }
      const input = this.inputs.get(id);
      // Nenhum comando ainda: está carregando a arena, e não pode ser atingido
      if (!input) player.protectTimer = PROTECT_MS;
      player.update(input ?? NO_INPUT, delta);
      // "Apertou agora" vale uma vez só
      if (input) {
        input.jumpPressed = false;
        input.weaponSlot = -1;
        input.weaponCycle = 0;
      }
    }
    this.combat!.update();
    this.combat!.clutter?.update(delta);
    if (!this.host) return;

    const secondsBefore = Math.ceil(this.timeLeft / 1000);
    this.timeLeft -= delta;
    if (Math.ceil(this.timeLeft / 1000) !== secondsBefore) this.pushMatchHud();
    if (this.timeLeft <= 0) return this.endMatch();

    this.snapTimer += delta;
    if (this.snapTimer >= 1000 / SNAP_RATE) {
      this.snapTimer = 0;
      this.host.broadcast({ t: 'snap', d: this.snapshot() });
    }
    this.flushEvents();
  }

  private flushEvents() {
    if (!this.host || !this.outbox.length) return;
    this.host.broadcast({ t: 'ev', e: this.outbox });
    this.outbox = [];
  }

  private tryPickup(player: Player, item: Pickup) {
    if (!item.available || player.dead || this.ended) return;
    if (!applyItem(item.def, player)) return;
    if (player === this.me) this.pickupFeedback(item);
    else play(itemSound(item.def), item);
    this.outbox.push({ k: 'pickup', pid: player.netId, item: this.pickups.indexOf(item) });
    item.take();
  }

  private pickupFeedback(item: Pickup) {
    const def = item.def;
    play(itemSound(def));
    if (def.kind === 'power') {
      this.game.events.emit(TOAST, POWERS[def.power].name, POWERS[def.power].hint);
    } else {
      this.fx.popText(item.x, item.y - 16, itemName(def));
    }
  }

  private onDied(player: Player, hit: Hit) {
    player.setVisible(false);
    this.combat!.show({ k: 'burst', x: r(player.x), y: r(player.y - 11), c: 0xb13e53 });

    // Placar: quem matou ganha 1 frag; suicídio (explosão própria) perde 1
    const killer = hit.attacker instanceof Player && hit.attacker !== player ? hit.attacker : null;
    const victim = this.scores.get(player.netId);
    if (victim) victim.deaths++;
    const credited = killer ? this.scores.get(killer.netId) : victim;
    if (credited) credited.frags += killer ? 1 : -1;
    this.announceKill(killer?.netId ?? null, player.netId, hit.weapon);
    this.outbox.push({ k: 'kill', killer: killer?.netId ?? null, victim: player.netId, weapon: hit.weapon });
    this.pushMatchHud();
    if (this.host && killer && credited && credited.frags >= FRAG_LIMIT) return this.endMatch();

    this.time.delayedCall(RESPAWN_MS, () => {
      if (!player.active || this.ended) return;
      const p = this.pickSpawn(player);
      player.respawn(p.x, p.y, SPAWN_HP, PROTECT_MS);
      player.arsenal.reset(START_WEAPONS);
    });
  }

  /** Ponto de nascimento mais longe dos outros (sorteado entre os 3 melhores, para não ficar previsível). */
  private pickSpawn(self: Target | null) {
    const others = this.combat ? [...this.combat.targets].filter((t) => t !== self && t.alive) : [];
    const scored = this.spawnPoints.map((p) => ({
      p,
      d: Math.min(Infinity, ...others.map((t) => Phaser.Math.Distance.Between(p.x, p.y, t.body.center.x, t.body.center.y))),
    }));
    scored.sort((a, b) => b.d - a.d);
    return Phaser.Utils.Array.GetRandom(scored.slice(0, 3)).p;
  }

  private snapshot(): Snapshot {
    const players = [...this.players].map(([id, pl]): PackedPlayer => {
      const flags =
        (pl.alive ? PF.alive : 0) |
        (pl.facing > 0 ? PF.right : 0) |
        (pl.crouching ? PF.crouch : 0) |
        (pl.onGround ? PF.ground : 0) |
        (pl.protectTimer > 0 ? PF.protect : 0);
      const powers = [...pl.powers].flatMap(([pid, ms]) => [POWER_IDS.indexOf(pid), Math.ceil(ms / 1000)]);
      const ammo = WEAPON_IDS.map((w) => {
        if (!pl.arsenal.has(w)) return -1;
        const n = pl.arsenal.ammoOf(w);
        return n === Infinity ? -2 : n;
      });
      const v = pl.body.velocity;
      return [id, r(pl.x), r(pl.y), r(v.x), r(v.y), r(pl.aim * 1000), flags, pl.vitals.hp, pl.vitals.armor, WEAPON_IDS.indexOf(pl.arsenal.current), powers, ammo, this.acks.get(id) ?? 0];
    });
    const missiles = (this.combat!.missiles.getChildren() as Missile[])
      .filter((m) => m.active)
      .map((m): Snapshot['m'][number] => [WEAPON_IDS.indexOf(m.def.id), r(m.x), r(m.y), r(m.body.velocity.x), r(m.body.velocity.y)]);
    return {
      p: players,
      m: missiles,
      i: this.pickups.map((pk) => (!pk.available ? -1 : pk.rolled ? WEAPON_IDS.indexOf(pk.rolled) + 1 : 0)),
      s: [...this.scores.values()],
      tl: Math.max(0, Math.ceil(this.timeLeft / 1000)),
    };
  }

  private endMatch() {
    if (this.ended) return;
    this.ended = true;
    this.physics.pause();
    const scores = [...this.scores.values()];
    this.flushEvents();
    this.host?.broadcast({ t: 'end', scores });
    this.showScores(scores);
  }

  // =====================================================================
  // Cliente
  // =====================================================================

  private setupClient() {
    const client = this.client!;
    const mine = this.roster.find((p) => p.id === this.myId);
    const spawn = this.spawnPoints[0];
    // Só o próprio jogador tem física (previsão de movimento); dano, munição e itens vêm do host
    this.me = new Player(this, spawn.x, spawn.y, null, {
      maxHp: 100,
      hp: SPAWN_HP,
      weapons: START_WEAPONS,
      doubleJump: true,
      skin: fighterKey(mine?.model ?? 0, mine?.skin ?? 0),
      authority: false,
    });
    this.me.netId = this.myId;
    this.players.set(this.myId, this.me);
    this.lighting.shade?.(...this.me.layers);
    this.me.collideGround(this.ground);
    this.wireLevel(this.me, false);

    const onMsg = (msg: HostMsg) => this.onHostMsg(msg);
    const onClosed = (reason: string) => {
      this.game.events.emit(TOAST, 'FIM DA CONEXÃO', reason);
      this.ended = true;
      this.time.delayedCall(2000, () => backToTitle(this));
    };
    client.on('msg', onMsg);
    client.on('closed', onClosed);
    this.cleanup.push(() => {
      client.off('msg', onMsg);
      client.off('closed', onClosed);
    });
  }

  private updateClient(local: InputState, delta: number) {
    this.me.update(local, delta);
    // Guarda onde a previsão deixou o jogador depois deste input (para comparar com o host depois)
    this.inputSeq++;
    this.history.push({ seq: this.inputSeq, x: this.me.x, y: this.me.y });
    if (this.history.length > HISTORY) this.history.shift();
    this.client!.send({ t: 'in', s: packInput(local, this.inputSeq) });
    const now = this.time.now;
    for (const remote of this.remotes.values()) remote.render(now);
    // Projéteis andam sozinhos entre um snapshot e outro
    const dt = delta / 1000;
    for (const g of this.ghostMissiles) {
      if (!g.img.visible) continue;
      if (g.gravity) g.vy += this.physics.world.gravity.y * dt;
      g.img.x += g.vx * dt;
      g.img.y += g.vy * dt;
      g.look.update(delta, g.vx, g.vy);
    }
  }

  private onHostMsg(msg: HostMsg) {
    switch (msg.t) {
      case 'snap':
        return this.applySnapshot(msg.d);
      case 'ev':
        return msg.e.forEach((e) => this.applyEvent(e));
      case 'end':
        this.ended = true;
        return this.showScores(msg.scores);
      case 'start':
        // Revanche
        this.scene.stop('Score');
        this.scene.restart({ mode: 'client', map: msg.map });
        return;
    }
  }

  private applySnapshot(snap: Snapshot) {
    const now = this.time.now;
    const seen = new Set<PlayerId>();
    for (const [id, x, y, vx, vy, aim, flags, hp, armor, weaponIdx, powers, ammo, ack] of snap.p) {
      seen.add(id);
      const weapon = WEAPON_IDS[weaponIdx];
      const alive = !!(flags & PF.alive);
      if (id === this.myId) {
        this.applySelf({ x, y, alive, hp, armor, weapon, powers, ammo, ack, protect: !!(flags & PF.protect) });
        continue;
      }
      let remote = this.remotes.get(id);
      if (!remote) {
        const lp = this.roster.find((p) => p.id === id);
        const skin = fighterKey(lp?.model ?? 0, lp?.skin ?? 0);
        remote = new RemotePlayer(this, skin);
        this.remotes.set(id, remote);
      }
      const invisible = powers.some((p, i) => i % 2 === 0 && POWER_IDS[p] === 'invis');
      remote.push(
        {
          x,
          y,
          vx,
          vy,
          aim: aim / 1000,
          alive,
          weapon,
          facingRight: !!(flags & PF.right),
          crouch: !!(flags & PF.crouch),
          ground: !!(flags & PF.ground),
          invisible,
          protect: !!(flags & PF.protect),
        },
        now,
      );
    }
    for (const [id, remote] of this.remotes) {
      if (seen.has(id)) continue;
      remote.destroy();
      this.remotes.delete(id);
    }

    // Projéteis
    snap.m.forEach(([w, x, y, vx, vy], i) => {
      let g = this.ghostMissiles[i];
      if (!g) {
        const img = this.add.sprite(0, 0, 'fx-shots');
        g = { img, look: new ProjectileLook(img), vx: 0, vy: 0, gravity: false };
        this.ghostMissiles.push(g);
      }
      const def = WEAPONS[WEAPON_IDS[w]];
      g.img.setPosition(x, y).setVisible(true);
      g.look.start(def.texture ?? '', vx, vy);
      g.vx = vx;
      g.vy = vy;
      g.gravity = !!def.gravity;
    });
    for (let i = snap.m.length; i < this.ghostMissiles.length; i++) {
      this.ghostMissiles[i].img.setVisible(false);
      this.ghostMissiles[i].look.stop();
    }

    // Itens
    snap.i.forEach((v, i) => {
      const pk = this.pickups[i];
      if (!pk) return;
      if (v > 0) pk.setRolled(WEAPON_IDS[v - 1]);
      pk.setAvailable(v >= 0);
    });

    this.scores = new Map(snap.s.map((row) => [row.id, row]));
    this.timeLeft = snap.tl * 1000;
    this.pushMatchHud();
  }

  /** Corrige a previsão do jogador local com o estado que veio do host. */
  private applySelf(s: {
    x: number;
    y: number;
    alive: boolean;
    ack: number;
    hp: number;
    armor: number;
    weapon: WeaponId;
    powers: number[];
    ammo: number[];
    protect: boolean;
  }) {
    const me = this.me;
    me.vitals.sync(s.hp, s.armor);
    me.arsenal.sync(
      WEAPON_IDS.flatMap((w, i): [WeaponId, number][] => (s.ammo[i] === -1 ? [] : [[w, s.ammo[i] === -2 ? Infinity : s.ammo[i]]])),
      s.weapon,
    );
    me.powers.clear();
    for (let i = 0; i < s.powers.length; i += 2) me.powers.set(POWER_IDS[s.powers[i]], s.powers[i + 1] * 1000);
    me.emit('powers');

    if (!s.alive) {
      if (!me.dead) {
        me.dead = true;
        me.anims.stop();
        me.setVisible(false);
        me.emit('died');
      }
      return;
    }
    // A proteção é decidida pelo host; aqui só mantém o pisca até o próximo snapshot
    me.protectTimer = s.protect ? 1000 / SNAP_RATE + 100 : 0;
    if (me.dead) {
      this.history = [];
      return me.respawn(s.x, s.y, s.hp, me.protectTimer);
    }

    // O host está atrás no tempo: compara com onde a previsão estava naquele mesmo input, não com o agora.
    const past = this.history.find((h) => h.seq === s.ack);
    this.history = this.history.filter((h) => h.seq > s.ack);
    if (!past) return;
    const ex = s.x - past.x;
    const ey = s.y - past.y;
    const err = Math.hypot(ex, ey);
    if (err <= NUDGE_DIST) return;
    const k = err > SNAP_DIST ? 1 : NUDGE;
    const dx = ex * k;
    const dy = ey * k;
    // O corpo físico copia a posição do sprite no próximo passo (velocidade e "no chão" continuam)
    me.setPosition(me.x + dx, me.y + dy);
    // As previsões seguintes já partiam do ponto errado: desloca junto, para não corrigir o mesmo erro de novo
    for (const h of this.history) {
      h.x += dx;
      h.y += dy;
    }
  }

  private applyEvent(e: NetEvent) {
    switch (e.k) {
      case 'fx':
        this.strife = STRIFE_MS;
        return this.visuals.render(e.v);
      case 'kill':
        return this.announceKill(e.killer, e.victim, e.weapon);
      case 'pickup': {
        const item = this.pickups[e.item];
        if (e.pid === this.myId && item) this.pickupFeedback(item);
        else if (item) play(itemSound(item.def), item);
        return;
      }
      case 'hurt':
        if (e.to !== this.myId || this.me.dead) return;
        this.me.body.velocity.x += e.kx;
        this.me.body.velocity.y += e.ky;
        this.me.emit('hurt');
        return;
      case 'hitmark':
        // O golpe comum já soa no sangue (visual)
        if (e.to !== this.myId) return;
        if (e.head) play('hit.skull');
        this.game.events.emit(HIT_MARK, { head: !!e.head });
        return;
      case 'left':
        this.game.events.emit(FEED, `${this.nameOf(e.id)} saiu`);
        return;
    }
  }

  // =====================================================================
  // Comum
  // =====================================================================

  /** Jogadores no minimapa (o próprio pisca; mortos e invisíveis não aparecem) */
  private mapDots(): MapDot[] {
    const skinOf = (id: PlayerId) => SKINS[this.roster.find((p) => p.id === id)?.skin ?? 0]?.dot ?? 0xf4f4f4;
    const dots: MapDot[] = [];
    for (const [id, pl] of this.players) {
      if (!pl.alive || (pl !== this.me && pl.hasPower('invis'))) continue;
      dots.push({ x: pl.x, y: pl.y, color: skinOf(id), me: pl === this.me });
    }
    for (const [id, rp] of this.remotes) if (rp.onMap) dots.push({ x: rp.x, y: rp.y, color: skinOf(id) });
    return dots;
  }

  /** Folha da roupa de um jogador (o retrato no placar) */
  private sheetOf(id: PlayerId) {
    const lp = this.roster.find((p) => p.id === id);
    return fighterKey(lp?.model ?? 0, lp?.skin ?? 0);
  }

  private nameOf(id: PlayerId) {
    if (id === this.myId) return 'Você';
    return this.roster.find((p) => p.id === id)?.name ?? '?';
  }

  private announceKill(killer: PlayerId | null, victim: PlayerId, weapon: string) {
    if (this.mode === 'solo') return;
    const fall = weapon === 'fall';
    const w = fall ? 'queda' : weapon in WEAPONS ? WEAPONS[weapon as WeaponId].name : '';
    const line: FeedLine =
      killer && weapon in WEAPONS
        ? { killer: this.nameOf(killer), weapon: weapon as WeaponId, victim: this.nameOf(victim), mine: killer === this.myId ? 'kill' : victim === this.myId ? 'death' : undefined }
        : killer
          ? `${this.nameOf(killer)} jogou ${this.nameOf(victim)} no abismo`
          : `${this.nameOf(victim)} ${fall ? 'caiu no abismo' : 'se explodiu'}`;
    this.game.events.emit(FEED, line);
    if (killer === this.myId) this.game.events.emit(HIT_MARK, { died: true });
    if (victim === this.myId) {
      const by = killer ? `${this.nameOf(killer)} · ${w}` : fall ? 'Caiu no abismo' : 'Sua própria explosão';
      this.game.events.emit(TOAST, 'VOCÊ MORREU', `${by} · renasce em ${RESPAWN_MS / 1000} s`);
    } else if (killer === this.myId) {
      play('frag');
      this.game.events.emit(TOAST, `VOCÊ ELIMINOU ${this.nameOf(victim).toUpperCase()}`, `${w}`);
    }
  }

  private pushMatchHud() {
    if (this.mode === 'solo') return;
    const hud: HudMatch = {
      timeLeft: Math.max(0, Math.ceil(this.timeLeft / 1000)),
      fragLimit: FRAG_LIMIT,
      me: this.myId,
      rows: [...this.scores.values()].map((s) => ({ ...s, name: this.nameOf(s.id), sheet: this.sheetOf(s.id) })),
    };
    this.registry.set(HUD_MATCH, hud);
  }

  private showScores(scores: ScoreRow[]) {
    play('toll');
    const host = this.host;
    const data: ScoreData = {
      scores: scores.map((s) => ({ ...s, name: this.nameOf(s.id), sheet: this.sheetOf(s.id) })),
      me: this.myId,
      host: !!host,
      rematch: host
        ? () => {
            host.broadcast({ t: 'start', map: this.mapKey });
            this.scene.stop('Score');
            this.scene.restart({ mode: 'host', map: this.mapKey });
          }
        : undefined,
    };
    this.scene.launch('Score', data);
  }
}
