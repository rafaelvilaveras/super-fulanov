import Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { device, onDevice } from '../controls/device';
import { pads } from '../controls/pads';
import { easeLight } from '../controls/phone';
import { touch } from '../controls/touch';
import { fixedCamera } from '../systems/View';
import { type Armory, ArsenalPanel, HUD_ARMORY } from '../ui/ArsenalPanel';
import { BossHud } from '../ui/bossHud';
import { Crosshair } from '../ui/Crosshair';
import { DuelHud } from '../ui/DuelHud';
import {
  FEED,
  type FeedLine,
  HEARTBEAT,
  HUD_ARSENAL,
  HUD_DUEL,
  HUD_LESSONS,
  HUD_MATCH,
  HUD_PHASE,
  HUD_POWERS,
  HUD_TOUCH,
  HUD_VITALS,
  type HudArsenal,
  type HudDuel,
  type HudLessons,
  type HudMatch,
  type HudPhase,
  type HudPowers,
  type HudVitals,
  type TouchReading,
} from '../ui/hud';
import { LessonHud } from '../ui/LessonHud';
import { MapHud, RIGHT_COLUMN } from '../ui/MapHud';
import { MatchHud } from '../ui/MatchHud';
import { StashHud } from '../ui/StashHud';
import { TOAST, Toasts } from '../ui/Toasts';
import { INK, write } from '../ui/type';
import { Vignette } from '../ui/Vignette';
import { LOW_LIFE, VitalsHud } from '../ui/VitalsHud';
import { WeaponHud } from '../ui/WeaponHud';
import { WeaponWheel } from '../ui/WeaponWheel';

export { TOAST };

/** As cenas de jogo: a mira só aparece com uma delas rodando */
const PLAYED = ['Game', 'Training', 'Arena'];
/** O quadro do treino no celular: no alto e no meio, longe dos botões na tela */
const ARMORY_TOUCH = { x: 195, y: 4 } as const;
/** O que se abre por cima do jogo (no multiplayer ele continua por baixo) */
const OVER = ['Pause', 'GameOver', 'Score', 'Cheat', 'Passage'];

/** HUD desenhado por cima do jogo, em uma cena paralela; cada parte dele está em ui/. */
export class UIScene extends Phaser.Scene {
  private boss!: BossHud;
  /** O que some durante as cenas dos chefes */
  private hud!: Phaser.GameObjects.Layer;
  private vitals!: VitalsHud;
  private weapon!: WeaponHud;
  private wheel!: WeaponWheel;
  private duel!: DuelHud;
  private stash!: StashHud;
  private map!: MapHud;
  private match!: MatchHud;
  private lessons!: LessonHud;
  private toasts!: Toasts;
  private aim!: Crosshair;
  private vignette!: Vignette;
  private armory: ArsenalPanel | null = null;
  private tab!: Phaser.Input.Keyboard.Key;
  /** Quadros por segundo, no canto de baixo */
  private fps!: Phaser.GameObjects.BitmapText;
  private fpsTimer = 0;
  private hp = Infinity;

  constructor() {
    super('UI');
  }

  create() {
    fixedCamera(this);
    // A cena é reaproveitada entre partidas: os campos não voltam ao valor inicial sozinhos
    this.armory = null;
    this.hp = Infinity;
    this.boss = new BossHud(this);
    this.vignette = new Vignette(this);
    const hud = (this.hud = this.add.layer());
    this.lessons = new LessonHud(this, hud); // antes da arma: ao trocar, o nome dela passa por cima
    this.vitals = new VitalsHud(this, hud);
    this.weapon = new WeaponHud(this, hud);
    this.duel = new DuelHud(this, hud);
    this.map = new MapHud(this, hud);
    this.stash = new StashHud(this, hud, RIGHT_COLUMN);
    this.match = new MatchHud(this, hud, { x: RIGHT_COLUMN.x, y: RIGHT_COLUMN.y + 34 });
    this.toasts = new Toasts(this);
    this.aim = new Crosshair(this);
    this.wheel = new WeaponWheel(this);
    this.fps = write(this, UI_WIDTH - 3, UI_HEIGHT - 5, '', { align: 1 }).setAlpha(0.8);
    this.tab = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.TAB);

    // A fase pode ficar pronta depois do HUD (cenário carregando): o primeiro valor de cada chave vem em 'setdata'
    const get = <T>(key: string) => this.registry.get(key) as T | null | undefined;
    const draws: Record<string, () => void> = {
      [HUD_VITALS]: () => this.showVitals(get<HudVitals>(HUD_VITALS) ?? undefined),
      [HUD_ARSENAL]: () => {
        const arsenal = get<HudArsenal>(HUD_ARSENAL) ?? undefined;
        this.weapon.show(arsenal);
        this.duel.carry(arsenal);
        this.wheel.carry(arsenal);
      },
      [HUD_DUEL]: () => {
        const duel = get<HudDuel>(HUD_DUEL) ?? null;
        this.duel.show(duel);
        this.stash.lower(!!duel);
      },
      [HUD_POWERS]: () => this.stash.showPowers(get<HudPowers>(HUD_POWERS) ?? undefined),
      [HUD_MATCH]: () => this.match.show(get<HudMatch>(HUD_MATCH)),
      [HUD_LESSONS]: () => this.lessons.show(get<HudLessons>(HUD_LESSONS) ?? null),
      [HUD_ARMORY]: () => {
        this.armory?.destroy();
        const armory = get<Armory>(HUD_ARMORY);
        const { x, y } = device() === 'touch' ? ARMORY_TOUCH : RIGHT_COLUMN;
        this.armory = armory ? new ArsenalPanel(this, hud, x, y, armory) : null;
      },
    };
    const onData = (_parent: unknown, key: string) => draws[key]?.();
    const onFeed = (line: FeedLine) => this.match.tell(line);
    const onToast = (title: string, hint?: string) => this.toasts.show(title, hint);
    const onBeat = () => this.vignette.beat();
    this.registry.events.on('setdata', onData).on('changedata', onData);
    this.game.events.on(FEED, onFeed).on(TOAST, onToast).on(HEARTBEAT, onBeat);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('setdata', onData).off('changedata', onData);
      this.game.events.off(FEED, onFeed).off(TOAST, onToast).off(HEARTBEAT, onBeat);
      touch.show(this.game, null);
    });
    for (const draw of Object.values(draws)) draw();
    onDevice(this, draws[HUD_ARMORY]);
  }

  private showVitals(v: HudVitals | undefined) {
    this.vitals.show(v);
    if (v && v.hp < this.hp && this.hp <= v.maxHp) this.vignette.hurt((this.hp - v.hp) / v.maxHp);
    this.hp = v?.hp ?? Infinity;
  }

  update(_time: number, delta: number) {
    this.showFps(delta);
    const vitals = this.registry.get(HUD_VITALS) as HudVitals | null | undefined;
    const covered = OVER.some((key) => this.scene.isActive(key));
    this.vitals.update(delta);
    this.weapon.update(delta);
    this.wheel.update(delta);
    this.duel.update(delta);
    this.map.update();
    this.stash.showKeys(this.registry.get(HUD_PHASE) as HudPhase | null | undefined);
    // No controle, o botão da esquerda no meio mostra o placar nas partidas e o mapa no resto; apertar o analógico da mira, o mapa
    const online = !!this.registry.get(HUD_MATCH);
    if (!covered && (pads.pressed('r3') || (!online && pads.pressed('view')))) this.map.toggle();
    const board = this.match.update(delta, (this.tab.isDown || pads.held('view')) && !covered);
    this.armory?.update();
    this.lessons.update(delta);
    // Com a pausa ou o mapa por cima, o aviso espera a vez em vez de aparecer por trás
    const aside = covered || this.map.whole;
    this.toasts.update(aside ? 0 : delta, board || aside);
    this.vignette.update(delta, !!vitals && vitals.hp > 0 && vitals.hp <= vitals.maxHp * LOW_LIFE);
    this.boss.update(delta);
    this.hud.setAlpha(this.map.whole ? 0 : 1 - this.boss.closed);
    const playing = PLAYED.some((key) => this.scene.isActive(key)) && !covered && this.boss.closed < 0.5;
    this.aim.update(delta, playing && !this.map.hover && !this.armory?.hover);
    const hands = playing && !this.map.whole && device() === 'touch' ? (this.registry.get(HUD_TOUCH) as TouchReading | null | undefined) : null;
    touch.show(this.game, hands?.() ?? null);
    if (playing && easeLight(delta)) this.toasts.show('LUZ SIMPLES', 'Para o jogo correr liso neste aparelho; a completa está em OPÇÕES');
  }

  /** 4 vezes por segundo; verde a partir de 55, dourado a partir de 30, vermelho abaixo */
  private showFps(delta: number) {
    this.fpsTimer -= delta;
    if (this.fpsTimer > 0) return;
    this.fpsTimer = 250;
    const fps = Math.round(this.game.loop.actualFps);
    this.fps.setText(`${fps} FPS`).setTint(fps >= 55 ? 0x5a8a5c : fps >= 30 ? INK.gold : INK.blood);
  }
}
