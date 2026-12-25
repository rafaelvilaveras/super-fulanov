import Phaser from 'phaser';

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

/** Quem está mirando: posição de onde sai o tiro. */
export interface Aimer {
  x: number;
  muzzleY: number;
}

/**
 * Lê teclado e mouse e produz o InputState. Mesmo esquema no jogo todo:
 * A/D ou ←→ movem, W/Espaço/Z/↑ pulam, S/↓ agacha, mouse mira, o botão esquerdo (ou X/J) atira ou corta,
 * o direito (ou L) usa o braço no Ato 2, Shift, C ou K dão a investida, 1-9, Q/E e a roda trocam de arma.
 */
export class Input {
  private keys: Record<Action, Phaser.Input.Keyboard.Key[]>;
  private prevJump = false;
  private prevDash = false;
  private slot = -1;
  private cycle = 0;
  /** Clique que abriu/fechou um menu não vira tiro nem golpe: ignora os botões até serem soltos */
  private mouseHeldOff = true;

  constructor(private scene: Phaser.Scene) {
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
    scene.events.on(Phaser.Scenes.Events.RESUME, () => (this.mouseHeldOff = true));
    const onUiClick = () => (this.mouseHeldOff = true);
    scene.game.events.on(UI_CLICK, onUiClick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.game.events.off(UI_CLICK, onUiClick));
    scene.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => (this.cycle = Math.sign(dy)));
  }

  private held(action: Action) {
    return this.keys[action].some((k) => k.isDown);
  }

  /** Lê o estado do frame. Chamar uma vez por frame. */
  read(aimer: Aimer): InputState {
    const moveX = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    const jump = this.held('jump');
    const state: InputState = {
      moveX,
      down: this.held('down'),
      jump,
      jumpPressed: jump && !this.prevJump,
      shoot: this.held('shoot'),
      aim: 0,
      weaponSlot: this.slot,
      weaponCycle: this.cycle,
    };
    this.prevJump = jump;
    this.slot = -1;
    this.cycle = 0;

    const pointer = this.scene.input.activePointer;
    const dash = this.held('dash');
    state.dash = dash && !this.prevDash;
    this.prevDash = dash;
    const world = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    state.aim = Math.atan2(world.y - aimer.muzzleY, world.x - aimer.x);
    const [left, right] = [pointer.leftButtonDown(), pointer.rightButtonDown()];
    if (!left && !right) this.mouseHeldOff = false;
    state.shoot ||= left && !this.mouseHeldOff;
    state.arm = this.held('arm') || (right && !this.mouseHeldOff);
    return state;
  }
}
