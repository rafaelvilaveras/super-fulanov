import Phaser from 'phaser';
import { device } from '../controls/device';
import { Marksman, type Quarry } from '../controls/marksman';
import { pads, STILL, type Stick } from '../controls/pads';
import { nextArm, Swap, wheel } from '../controls/swap';
import { touch } from '../controls/touch';
import type { Player } from '../entities/Player';
import { getSetting } from './Settings';

/**
 * Comandos do jogador em um frame. É serializável: no multiplayer é isto que o cliente
 * manda para o host, que roda o mesmo Player.update com o input remoto.
 */
export interface InputState {
  /** -1 esquerda, 0 parado, 1 direita */
  moveX: number;
  down: boolean;
  jump: boolean;
  /** true só no frame em que o pulo foi apertado */
  jumpPressed: boolean;
  /** Botão de tiro segurado (as armas atiram no ritmo delas) */
  shoot: boolean;
  /** Ângulo da mira em radianos (0 = direita, π/2 = baixo) */
  aim: number;
  /** Tecla numérica apertada neste frame (0-9), ou -1 */
  weaponSlot: number;
  /** -1 arma anterior, 1 próxima, 0 nada */
  weaponCycle: number;
  /** Investida (Ato 2): true só no frame em que a tecla foi apertada; não vai pela rede */
  dash?: boolean;
  /** Braço esquerdo (Ato 2) segurado: toque apara, segurar age; não vai pela rede */
  arm?: boolean;
}

export const NO_INPUT: InputState = {
  moveX: 0, down: false, jump: false, jumpPressed: false, shoot: false, aim: 0, weaponSlot: -1, weaponCycle: 0,
};

type Action = 'left' | 'right' | 'down' | 'jump' | 'shoot' | 'dash' | 'arm';

/** Evento global (game.events) emitido ao clicar num botão do HUD: o clique não vira tiro */
export const UI_CLICK = 'ui-click';

/** O analógico anda a partir desta força para o lado */
const WALK = 0.3;
/** Agachar no analógico: até tantos graus de quem aponta reto para baixo (e até quantos ele continua agachado) */
const DUCK = { on: 40, off: 52, force: 0.5 } as const;

/** Onde a mira se desenha: na tela (px do canvas), quanto aparece (0 a 1) e, sem o mouse, em quem ela está presa */
export interface Sighting {
  x: number;
  y: number;
  strength: number;
  lock?: object | null;
}

/**
 * Lê teclado e mouse, controle e toque, e produz o InputState. Mesmo esquema no jogo todo:
 * A/D ou ←→ movem, W/Espaço/Z/↑ pulam, S/↓ agacha, mouse mira, o botão esquerdo (ou X/J) atira ou corta,
 * o direito (ou L) usa o braço no Ato 2, Shift, C ou K dão a investida, 1-9, Q/E e a roda trocam de arma.
 * Controle: o analógico esquerdo ou o direcional movem, o direito mira, A pula, X ou o gatilho direito atacam, Y ou o esquerdo
 * usam o braço, B dá a investida, RB passa para a próxima arma (segurado, abre a roda) e LB para a anterior ou a próxima forma.
 * Sem mouse, quem mira é o `Marksman` (controls/marksman.ts). Os botões na tela estão em controls/touch.ts.
 */
export class Input {
  private keys: Record<Action, Phaser.Input.Keyboard.Key[]>;
  private prevJump = false;
  private prevDash = false;
  private ducking = false;
  private slot = -1;
  private cycle = 0;
  /** Clique que abriu/fechou um menu não vira tiro nem golpe: ignora os botões até serem soltos */
  private mouseHeldOff = true;
  private readonly marksman: Marksman;
  private readonly swap = new Swap();

  /** `quarry`: em que a mira automática pode mirar; `duel`: contra outros jogadores ela ajuda menos */
  constructor(
    private scene: Phaser.Scene,
    quarry: Quarry,
    duel = false,
  ) {
    this.marksman = new Marksman(quarry, duel);
    const kb = scene.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    const add = (...codes: number[]) => codes.map((c) => kb.addKey(c));
    this.keys = {
      left: add(K.LEFT, K.A),
      right: add(K.RIGHT, K.D),
      down: add(K.DOWN, K.S),
      jump: add(K.W, K.UP, K.SPACE, K.Z),
      shoot: add(K.X, K.J),
      dash: add(K.SHIFT, K.C, K.K),
      arm: add(K.L),
    };

    kb.on('keydown', (e: KeyboardEvent) => {
      if (/^Digit\d$/.test(e.code)) this.slot = Number(e.code.slice(5));
      else if (e.code === 'KeyQ') this.cycle = -1;
      else if (e.code === 'KeyE') this.cycle = 1;
    });
    this.letGo();
    scene.events.on(Phaser.Scenes.Events.RESUME, () => this.letGo());
    const onUiClick = () => (this.mouseHeldOff = true);
    scene.game.events.on(UI_CLICK, onUiClick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.game.events.off(UI_CLICK, onUiClick);
      this.swap.close();
    });
    scene.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => (this.cycle = Math.sign(dy)));
  }

  /** O que já estava apertado (a escolha no menu) só vale depois de solto */
  private letGo() {
    this.mouseHeldOff = true;
    this.swap.close();
    pads.hush();
    touch.hush();
  }

  private held(action: Action) {
    return this.keys[action].some((k) => k.isDown);
  }

  /** Lê o estado do frame. Chamar uma vez por frame. */
  read(player: Player, delta: number): InputState {
    const { arsenal } = player;
    const duel = !!player.duelist;
    const push = this.push();
    const side = push.x * push.force;
    const walk = Number(this.held('right') || pads.held('right') || side > WALK) - Number(this.held('left') || pads.held('left') || side < -WALK);
    this.ducking = push.y > 0 && push.force > DUCK.force && Math.abs(push.x) < Math.sin(Phaser.Math.DegToRad(this.ducking ? DUCK.off : DUCK.on));

    // Com a roda aberta, o analógico da mira escolhe a arma
    const swapped = this.swap.read(pads.held('rb') || touch.swap, touch.swap ? touch.point : pads.right, arsenal, delta);
    const [lb, y] = [pads.pressed('lb'), pads.held('y')];
    const jump = this.held('jump') || pads.held('a') || touch.jump;
    const dash = this.held('dash') || pads.held('b') || touch.dash;
    const [left, right] = this.clicks();
    const state: InputState = {
      moveX: walk,
      down: this.held('down') || pads.held('down') || this.ducking,
      jump,
      jumpPressed: jump && !this.prevJump,
      shoot: this.held('shoot') || left || pads.held('x') || pads.held('rt') || touch.attack,
      aim: 0,
      weaponSlot: this.slot >= 0 ? this.slot : swapped.slot >= 0 ? swapped.slot : lb && duel ? nextArm(arsenal) : -1,
      weaponCycle: this.cycle || swapped.cycle || (duel ? 0 : Number(pads.pressed('y')) - Number(lb)),
      dash: dash && !this.prevDash,
      arm: this.held('arm') || right || pads.held('lt') || (duel && y) || touch.arm,
    };
    this.prevJump = jump;
    this.prevDash = dash;
    this.slot = -1;
    this.cycle = 0;
    state.aim = this.aim(player, state, push, delta);
    return state;
  }

  /** Com um menu por cima (no multiplayer o jogo não para): ele fica parado, olhando para onde estava */
  idle(player: Player): InputState {
    this.letGo();
    return { ...NO_INPUT, aim: player.aim };
  }

  private clicks() {
    const { activePointer: pointer } = this.scene.input;
    const [left, right] = device() === 'mouse' ? [pointer.leftButtonDown(), pointer.rightButtonDown()] : [false, false];
    if (!left && !right) this.mouseHeldOff = false;
    return this.mouseHeldOff ? [false, false] : [left, right];
  }

  /** O analógico que anda */
  private push(): Stick {
    return touch.push.force ? touch.push : pads.left;
  }

  private aim(player: Player, { shoot, arm }: InputState, push: Stick, delta: number) {
    if (device() === 'mouse') {
      this.marksman.rest();
      const { x, y } = this.pointed();
      return Math.atan2(y - player.muzzleY, x - player.x);
    }
    const turn = wheel.open ? STILL : touch.turn.force ? touch.turn : pads.right;
    return this.marksman.take(
      player,
      { push, turn, attack: shoot, arm: !!arm, auto: getSetting('autoAim'), climbs: device() === 'pad' },
      this.scene.cameras.main.worldView,
      delta,
    );
  }

  /** Onde o mouse está no mundo */
  private pointed() {
    const { activePointer: pointer } = this.scene.input;
    return this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
  }

  /** Onde desenhar a mira, com a câmera como está agora; null antes de o mouse se mexer (não se sabe onde ele está) */
  sighting(player: Player): Sighting | null {
    const { activePointer: pointer } = this.scene.input;
    if (device() === 'mouse') return pointer.moveTime ? { x: pointer.x, y: pointer.y, strength: 1 } : null;
    const { worldView: view, zoom } = this.scene.cameras.main;
    const { x, y, strength, lock } = this.marksman.place(player);
    return { x: (x - view.x) * zoom, y: (y - view.y) * zoom, strength, lock };
  }
  /** Do ombro dele até onde mira (px) */
  reach(player: Player) {
    const { x, y } = device() === 'mouse' ? this.pointed() : this.marksman.place(player);
    return Math.hypot(x - player.x, y - player.muzzleY);
  }
}
