import type Phaser from 'phaser';
import { getSetting } from '../systems/Settings';
import { PIECES } from '../ui/type';
import { sendCommand } from './commands';
import { STILL, type Stick } from './pads';

// Os controles na tela do celular, por cima da janela inteira: aproveitam as faixas pretas dos lados do jogo. À esquerda, um
// analógico que nasce onde o dedo encosta; à direita, os botões. O de atacar e o do braço também são analógicos: arrastar mira.
// São elementos da página, e não do Phaser, porque precisam sair da área do jogo. O `Input` os lê como lê o controle.

/** O que os botões mostram agora; null esconde tudo */
export interface TouchFace {
  act: number;
  /** Desenhos (texturas do jogo) do que se tem em cada mão; vazio: nada */
  hand: string;
  arm: string;
  dash: boolean;
  /** Tem mais de uma arma para trocar */
  swap: boolean;
}

type Name = 'attack' | 'jump' | 'arm' | 'dash' | 'swap' | 'pause';
/** Lugar do meio de cada botão, a partir da direita e de baixo, e o raio dele: em centésimos do lado menor da janela */
const PLACE: Record<Exclude<Name, 'pause'>, { x: number; y: number; r: number; ring: string }> = {
  attack: { x: 16.5, y: 17, r: 12, ring: 'toque-g' },
  jump: { x: 40, y: 12.5, r: 9.2, ring: 'toque-m' },
  arm: { x: 12.5, y: 42, r: 9.2, ring: 'toque-m' },
  dash: { x: 33.5, y: 32.5, r: 7.8, ring: 'toque-p' },
  swap: { x: 30, y: 51, r: 7.8, ring: 'toque-p' },
};
/** No Ato 1, sem braço nem investida, a troca fica mais perto do polegar */
const SWAP_ACT1 = { x: 33.5, y: 32.5 } as const;
const PAUSE = { r: 5.8, ring: 'toque-pp' } as const;
/** O analógico em descanso (a partir da esquerda e de baixo), o raio da base, o do punho e até onde ele vai */
const STICK = { x: 23, y: 25, r: 14, grip: 6.6, reach: 9 } as const;
/** A parte da tela, a partir da esquerda e de cima, em que o dedo faz nascer o analógico */
const HOLD = { w: 0.42, top: 0.26 } as const;
/** Tamanho de um centésimo na tela (px): nem apertado no telefone, nem longe do polegar no tablet */
const UNIT = { min: 3.2, max: 5.6 } as const;
/** Punho parado até aqui, e as fatias do analógico em que ele pula (graus acima do horizonte: para começar e para parar) */
const SLACK = 0.2;
const LEAP = { on: 42, off: 16, force: 0.55 } as const;
/** Os botões que miram: até onde o dedo arrasta (centésimos), quanto dele ainda é só apertar e quanto já atira com a mira à mão */
const DRAG = { reach: 11, slack: 0.3, fire: 0.55 } as const;
/** Com a mira à mão: segurar sem arrastar por este tempo também ataca, e um toque curto ataca por este outro (ms) */
const PRESS_MS = 170;
const TAP_MS = 80;

/** Atrás de cada botão, para ele se ver em qualquer paisagem */
const SHADE = 'rgba(5, 3, 8, 0.3)';
/** O contorno do que se tem nas mãos: o aço escuro de uma arma some no escuro do jogo */
const EDGE = '#a89c90';
/** Quanto aparecem o aro e o desenho de cada botão, em descanso e apertados */
const SHOWN = { ring: [0.6, 1], face: [0.85, 1], pause: [0.6, 1] } as const;

const { hypot, min, max } = Math;

/** Um dedo num botão: por onde entrou e onde está */
interface Finger {
  id: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  since: number;
}

/** Quanto o dedo arrastou, de 0 a 1, com a folga do meio descontada */
function pull({ x0, y0, x, y }: Finger, reach: number, slack: number): Stick {
  const [dx, dy] = [x - x0, y - y0];
  const far = hypot(dx, dy);
  if (far <= reach * slack) return STILL;
  // Passou da folga, o rumo já vale: 0,3 é a força em que o Marksman confia nele
  return { x: dx / far, y: dy / far, force: min(1, 0.3 + (0.7 * (far - reach * slack)) / (reach * (1 - slack))) };
}

/** Uma peça num canvas próprio, do tamanho pedido na tela */
class Plate {
  readonly el = document.createElement('canvas');
  private drawn = '';

  constructor(into: HTMLElement, pixelated = true) {
    Object.assign(this.el.style, { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none' });
    if (pixelated) this.el.style.imageRendering = 'pixelated';
    into.append(this.el);
  }

  /** Textura (ou peça do atlas das telas), com a largura `width` ou o que couber em `box` (px da tela) */
  show(game: Phaser.Game, key: string, fit: { width?: number; box?: [w: number, h: number]; edge?: boolean }) {
    const id = `${key}|${fit.width}|${fit.box}`;
    if (id === this.drawn) return;
    this.drawn = id;
    const { textures } = game;
    const atlas = textures.exists(PIECES) ? textures.get(PIECES) : null;
    const piece = atlas?.has(key);
    if (!key || (!piece && !textures.exists(key))) return void (this.el.style.display = 'none');
    const frame = piece ? atlas!.get(key) : textures.getFrame(key);
    // O recorte tem o tamanho do quadro inteiro, para a peça ficar no meio, e mais 1 px em volta para o contorno
    const { cutX, cutY, cutWidth, cutHeight, x, y } = frame;
    const [w, h] = [frame.realWidth + 2, frame.realHeight + 2];
    const canvas = this.el;
    [canvas.width, canvas.height] = [w, h];
    const ctx = canvas.getContext('2d')!;
    const stamp = (dx: number, dy: number) =>
      ctx.drawImage(frame.source.image as CanvasImageSource, cutX, cutY, cutWidth, cutHeight, x + 1 + dx, y + 1 + dy, cutWidth, cutHeight);
    if (fit.edge) {
      for (const [dx, dy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ])
        stamp(dx, dy);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = EDGE;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    stamp(0, 0);
    const k = fit.width ? fit.width / (w - 2) : min(fit.box![0] / w, fit.box![1] / h);
    Object.assign(canvas.style, { display: '', width: `${w * k}px`, height: `${h * k}px` });
  }
}

class Touch {
  /** O analógico que anda, o que mira e o que aponta na roda de armas */
  push: Stick = STILL;
  turn: Stick = STILL;
  point: Stick = STILL;
  jump = false;
  attack = false;
  arm = false;
  dash = false;
  swap = false;

  private game: Phaser.Game | null = null;
  private root: HTMLElement | null = null;
  private keys = new Map<Name, { el: HTMLElement; ring: Plate; face: Plate }>();
  private fingers = new Map<Name | 'stick', Finger>();
  /** Encostados desde o último quadro: um toque curto demais ainda vale um */
  private fresh = new Set<Name | 'stick'>();
  private base!: { el: HTMLElement; ring: Plate; grip: Plate };
  private face: TouchFace | null = null;
  private unit = 4;
  private leaping = false;
  private tapUntil = 0;

  /** Põe os controles na página */
  private mount(game: Phaser.Game) {
    this.game = game;
    const root = (this.root = document.createElement('div'));
    Object.assign(root.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '5',
      display: 'none',
      pointerEvents: 'none',
      touchAction: 'none',
      userSelect: 'none',
      padding: 'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)',
    } satisfies Partial<CSSStyleDeclaration>);
    root.style.setProperty('-webkit-user-select', 'none');
    root.style.setProperty('-webkit-touch-callout', 'none');
    const zone = this.piece(root, 'auto');
    this.listen(zone, 'stick');
    const el = this.piece(root);
    Object.assign(el.style, { background: SHADE, borderRadius: '50%' });
    this.base = { el, ring: new Plate(el), grip: new Plate(el) };
    for (const name of ['swap', 'dash', 'jump', 'arm', 'attack', 'pause'] as Name[]) {
      const key = this.piece(root, 'auto');
      Object.assign(key.style, { background: SHADE, borderRadius: '50%' });
      this.keys.set(name, { el: key, ring: new Plate(key), face: new Plate(key) });
      this.listen(key, name);
    }
    this.zone = zone;
    document.body.append(root);
    window.addEventListener('resize', () => this.lay());
  }
  private zone!: HTMLElement;

  private piece(root: HTMLElement, pointerEvents = 'none') {
    const el = document.createElement('div');
    Object.assign(el.style, { position: 'absolute', pointerEvents, touchAction: 'none' });
    root.append(el);
    return el;
  }

  /** Mostra os botões do que ele tem em mãos, ou esconde tudo (null) */
  show(game: Phaser.Game, face: TouchFace | null) {
    const { face: was } = this;
    if (face === was || (face && was && Object.entries(face).every(([k, v]) => was[k as keyof TouchFace] === v))) return;
    if (!this.root) this.mount(game);
    this.face = face;
    this.root!.style.display = face ? '' : 'none';
    if (!face) return this.drop();
    this.lay();
  }

  /** Larga tudo o que estava apertado */
  private drop() {
    this.fingers.clear();
    this.fresh.clear();
    this.tapUntil = 0;
    this.read();
    this.paint();
  }
  /** A cena voltou: o que segue apertado só vale depois de solto (o analógico, na hora) */
  hush() {
    for (const name of [...this.fingers.keys()]) if (name !== 'stick') this.fingers.delete(name);
    this.fresh.clear();
    this.tapUntil = 0;
    this.read();
    this.paint();
  }

  // ---------- desenho ----------
  /** Tamanhos e lugares, para a janela de agora */
  private lay() {
    const { game, face, root } = this;
    if (!game || !face || !root) return;
    const [w, h] = [innerWidth, innerHeight];
    const u = (this.unit = max(UNIT.min, min(UNIT.max, min(w, h) / 100)));
    const suit = face.act === 2 ? 2 : 1;
    Object.assign(this.zone.style, { left: '0', bottom: '0', width: `${w * HOLD.w}px`, height: `${h * (1 - HOLD.top)}px` });
    const put = (el: HTMLElement, r: number, right: string, bottom: string) =>
      Object.assign(el.style, {
        width: `${r * 2 * u}px`,
        height: `${r * 2 * u}px`,
        right: `calc(${right} - ${r * u}px)`,
        bottom: `calc(${bottom} - ${r * u}px)`,
      });
    for (const [name, key] of this.keys) {
      const on = { attack: !!face.hand, jump: true, pause: true, arm: !!face.arm, dash: face.dash, swap: face.swap }[name];
      key.el.style.display = on ? '' : 'none';
      if (!on) continue;
      if (name === 'pause') this.layPause(key.el, u);
      else {
        const { x, y, r } = { ...PLACE[name], ...(name === 'swap' && suit === 1 ? SWAP_ACT1 : {}) };
        put(key.el, r, `env(safe-area-inset-right, 0px) + ${x * u}px`, `env(safe-area-inset-bottom, 0px) + ${y * u}px`);
      }
      const { r, ring } = name === 'pause' ? PAUSE : PLACE[name];
      key.ring.show(game, `${ring}-${suit}`, { width: r * 2.14 * u });
      const icon = { attack: face.hand, arm: face.arm, jump: 'toque-pulo', dash: 'toque-investida', swap: 'toque-troca', pause: 'toque-pausa' }[name];
      const held = name === 'attack' || name === 'arm';
      key.face.show(game, icon, { box: [r * (held ? 1.4 : 0.92) * u, r * 0.92 * u], edge: held });
    }
    this.base.ring.show(game, `toque-base-${suit}`, { width: STICK.r * 2.12 * u });
    this.base.grip.show(game, `toque-punho-${suit}`, { width: STICK.grip * 2.2 * u });
    this.paint();
  }

  /** A pausa vai para a faixa preta, se houver; senão, para o lado do minimapa */
  private layPause(el: HTMLElement, u: number) {
    const canvas = this.game!.canvas.getBoundingClientRect();
    const size = PAUSE.r * 2 * u;
    const [bar, above] = [innerWidth - canvas.right, canvas.top];
    const right = bar >= size + 8 ? (bar - size) / 2 : above >= size + 8 ? 10 : bar + (canvas.width * 74) / 320;
    const top = bar >= size + 8 ? 12 : above >= size + 8 ? (above - size) / 2 : canvas.top + 6;
    Object.assign(el.style, {
      width: `${size}px`,
      height: `${size}px`,
      right: `max(${right}px, env(safe-area-inset-right, 0px))`,
      top: `max(${top}px, env(safe-area-inset-top, 0px))`,
      bottom: '',
    });
  }

  /** O que muda a cada toque: o punho, o brilho dos apertados e o desenho que segue o dedo */
  private paint() {
    const { base, unit: u, fingers } = this;
    if (!base || !this.face) return;
    const stick = fingers.get('stick');
    const size = STICK.r * 2 * u;
    const [x, y] = stick ? [stick.x0, stick.y0] : [STICK.x * u, innerHeight - STICK.y * u];
    Object.assign(base.el.style, {
      width: `${size}px`,
      height: `${size}px`,
      left: stick ? `${x - size / 2}px` : `calc(${x - size / 2}px + env(safe-area-inset-left, 0px))`,
      top: `${y - size / 2}px`,
      opacity: stick ? '0.85' : '0.4',
    });
    const move = (el: HTMLElement, dx: number, dy: number) => (el.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`);
    const lean = (f: Finger | undefined, reach: number): [number, number] => {
      if (!f) return [0, 0];
      const [dx, dy] = [f.x - f.x0, f.y - f.y0];
      const k = min(1, reach / max(1, hypot(dx, dy)));
      return [dx * k, dy * k];
    };
    move(base.grip.el, ...lean(stick, STICK.reach * u));
    for (const [name, { el, ring, face }] of this.keys) {
      const finger = fingers.get(name);
      const on = finger ? 1 : 0;
      ring.el.style.opacity = String(SHOWN.ring[on]);
      face.el.style.opacity = String(SHOWN[name === 'pause' ? 'pause' : 'face'][on]);
      el.style.filter = finger ? 'brightness(1.35)' : '';
      if (name === 'attack' || name === 'arm') move(face.el, ...lean(finger, PLACE[name].r * 0.55 * u));
    }
  }

  // ---------- dedos ----------
  private listen(el: HTMLElement, name: Name | 'stick') {
    const { fingers } = this;
    const mine = (e: TouchEvent) => {
      const finger = fingers.get(name);
      return finger && [...e.changedTouches].find((t) => t.identifier === finger.id);
    };
    const handle = (type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel', fn: (e: TouchEvent) => void) =>
      el.addEventListener(
        type,
        (e) => {
          // O jogo por baixo não vê este toque
          e.preventDefault();
          e.stopPropagation();
          fn(e);
          this.paint();
        },
        { passive: false },
      );
    handle('touchstart', (e) => {
      const t = e.changedTouches[0];
      if (fingers.has(name)) return;
      fingers.set(name, { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, since: performance.now() });
      this.fresh.add(name);
    });
    handle('touchmove', (e) => {
      const t = mine(e);
      const finger = fingers.get(name);
      if (!t || !finger) return;
      [finger.x, finger.y] = [t.clientX, t.clientY];
      // Foi longe demais: a origem vem atrás do dedo, e voltar é na hora
      const reach = (name === 'stick' ? STICK.reach : DRAG.reach) * this.unit * 1.2;
      const [dx, dy] = [finger.x - finger.x0, finger.y - finger.y0];
      const over = hypot(dx, dy) - reach;
      if (over > 0) {
        finger.x0 += (dx * over) / (over + reach);
        finger.y0 += (dy * over) / (over + reach);
      }
    });
    const lift = (e: TouchEvent, cancelled: boolean) => {
      const finger = fingers.get(name);
      if (!finger || !mine(e)) return;
      fingers.delete(name);
      if (cancelled) return;
      const now = performance.now();
      if (name === 'pause') sendCommand('pause');
      // Com a mira à mão, um toque curto ataca para onde ele já aponta
      if (name === 'attack' && now - finger.since < PRESS_MS && !pull(finger, DRAG.reach * this.unit, DRAG.slack).force) this.tapUntil = now + TAP_MS;
    };
    handle('touchend', (e) => lift(e, false));
    handle('touchcancel', (e) => lift(e, true));
  }

  /** O que os dedos querem dizer; uma vez por quadro, antes das cenas */
  read() {
    const { fingers, fresh, unit: u } = this;
    const now = performance.now();
    const on = (name: Name) => fingers.has(name) || fresh.has(name);
    const stick = fingers.get('stick');
    const push = stick ? pull(stick, STICK.reach * u, SLACK) : STILL;
    this.push = push;
    const rise = push.force ? (Math.atan2(-push.y, Math.abs(push.x)) * 180) / Math.PI : 0;
    this.leaping = push.force > LEAP.force && rise > (this.leaping ? LEAP.off : LEAP.on);
    this.jump = this.leaping || on('jump');
    this.dash = on('dash');
    this.swap = on('swap');
    this.arm = on('arm');

    const drag = (name: Name) => {
      const finger = fingers.get(name);
      return finger ? pull(finger, DRAG.reach * u, DRAG.slack) : STILL;
    };
    const [hand, arm] = [drag('attack'), drag('arm')];
    this.turn = hand.force > arm.force ? hand : arm;
    this.point = drag('swap');
    // Com a mira automática, encostar já ataca; à mão, só depois de apontar, ou segurando
    const attack = fingers.get('attack');
    if (getSetting('autoAim')) this.attack = on('attack');
    else this.attack = attack ? hand.force > DRAG.fire || (!hand.force && now - attack.since > PRESS_MS) : now < this.tapUntil;
    fresh.clear();
  }
}

export const touch = new Touch();
