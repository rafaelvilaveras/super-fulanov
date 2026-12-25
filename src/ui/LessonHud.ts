import Phaser from 'phaser';
import { UI_HEIGHT } from '../config';
import { device, onDevice } from '../controls/device';
import { keysFor } from '../controls/words';
import type { HudLesson, HudLessons } from './hud';
import { type Keycap, keycaps, keysWidth, layKeys } from './keycaps';
import { diamond } from './ornaments';
import { accentOf } from './panel';
import { INK, write } from './type';
import { shade } from './WeaponHud';

// As lições das fases que ensinam a jogar. No lugar em que se precisa dela, cada uma é uma placa no mundo (systems/Signs.ts). Quem
// segue em frente sem a cumprir a leva junto: ela se desdobra numa linha, no canto de baixo da tela, e dali só sai cumprida ou
// com o fim da fase.

const { Clamp: clamp, Linear: mix } = Phaser.Math;
const smooth = (k: number) => k * k * (3 - 2 * k);

/** Ritmo da tecla: espera, toque, quanto fica apertada a que é para segurar e o descanso (ms) */
const BEAT = { wait: 250, tap: 170, hold: 1100, chord: 320, rest: 620 };
/** Do meio das teclas ao que elas fazem: na placa, embaixo; na linha, ao lado */
const BELOW = 11.5;
const BESIDE = 5;

/** Quando cada tecla está apertada, numa volta de `cycle` ms */
function rhythm(caps: Keycap[]) {
  const beats: { cap: Keycap; from: number; to: number; long: boolean }[] = [];
  let t = BEAT.wait;
  caps.forEach((cap, i) => {
    if (!cap.key) return;
    const long = caps[i - 1]?.text === 'segurar';
    const chord = caps[i + 1]?.text === '+';
    // "S + ESPAÇO": a primeira segue apertada enquanto a outra bate
    const held = long ? BEAT.hold : chord && caps[i + 2].key ? BEAT.chord + BEAT.tap + 160 : BEAT.tap;
    beats.push({ cap, from: t, to: t + held, long });
    t += chord ? BEAT.chord : held + BEAT.rest / 2;
  });
  return { beats, cycle: Math.max(...beats.map((b) => b.to)) + BEAT.rest };
}

/** Uma lição desenhada: as teclas do aparelho em uso, afundando do jeito certo, e o que elas fazem */
export class LessonPlate {
  readonly root: Phaser.GameObjects.Container;
  /** Comprimento dela em linha */
  readonly length: number;
  private readonly caps: Keycap[];
  private readonly wide: number;
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly verb: Phaser.GameObjects.BitmapText;
  private readonly more: Phaser.GameObjects.BitmapText;
  /** Onde o texto fica com o meio das letras na altura 0 */
  private readonly rise: number;
  private readonly accent: number;
  private readonly beats;
  private readonly cycle: number;
  private t = 0;
  /** Quantas vezes o movimento das teclas já se repetiu */
  private turns = 0;

  constructor(scene: Phaser.Scene, { keys, verb, more }: Pick<HudLesson, 'keys' | 'verb' | 'more'>, act: number) {
    const accent = (this.accent = accentOf(act));
    const caps = (this.caps = keycaps(scene, keysFor(keys, act)));
    this.wide = keysWidth(caps);
    this.verb = write(scene, 0, 0, verb);
    this.more = write(scene, 0, 0, more, { color: INK.dim });
    this.rise = this.verb.y;
    this.length = this.wide + BESIDE + this.verb.width + (more ? 3 + this.more.width : 0);
    const half = Math.ceil(Math.max(this.wide, this.verb.width) / 2) + 6;
    this.back = scene.add.graphics();
    this.back.fillStyle(0x08060c, 0.8).fillRect(-half, -8.5, half * 2, 27);
    this.back
      .fillStyle(accent, 0.75)
      .fillRect(-half, -8.5, half * 2, 0.5)
      .fillRect(-half, 18, half * 2, 0.5);
    this.bar = scene.add.graphics();
    this.root = scene.add.container(0, 0, [this.back, ...caps.flatMap(({ objects }) => objects), this.bar, this.verb, this.more]);
    ({ beats: this.beats, cycle: this.cycle } = rhythm(caps));
    this.fold(0);
  }

  /** De placa (0), com o que as teclas fazem embaixo delas, a linha (1), com isso ao lado e o resto da frase */
  fold(k: number) {
    const { wide, verb, more, rise } = this;
    layKeys(this.caps, mix(-Math.round(wide) / 2, 0, k), 0);
    verb.setPosition(mix(-Math.round(verb.width) / 2, wide + BESIDE, k), rise + mix(BELOW, 0, k));
    more.setPosition(wide + BESIDE + verb.width + 3, rise).setAlpha(Math.max(0, 2 * k - 1));
    // A moldura fica para trás logo na saída
    this.back.setAlpha(Math.max(0, 1 - 3 * k));
  }

  /** As teclas batem; depois de `turns` voltas, sossegam */
  update(delta: number, turns = Infinity) {
    if (this.turns >= turns) return;
    this.t += delta;
    if (this.t >= this.cycle) this.turns++;
    this.t %= this.cycle;
    this.bar.clear();
    for (const { cap, from, to, long } of this.beats) {
      const down = this.t >= from && this.t < to;
      cap.press(down);
      if (!long || this.turns >= turns) continue;
      // Segurar: um filete enche embaixo do botão
      const left = this.leftOf(cap) - 2;
      const w = cap.w + 4;
      this.bar.fillStyle(INK.iron, 0.6).fillRect(left, 6, w, 1);
      if (down) this.bar.fillStyle(this.accent).fillRect(left, 6, (w * (this.t - from)) / (to - from), 1);
    }
  }
  private leftOf({ objects: [first], w }: Keycap) {
    return first.type === 'Image' ? first.x - w / 2 : first.x;
  }

  /** Cumprida: acende */
  light() {
    this.bar.clear();
    for (const cap of this.caps) cap.press(false);
    this.verb.setTint(this.accent);
    this.more.setTint(this.accent);
  }
}

/** Onde fica a mais antiga, a altura de cada linha e a distância entre as duas colunas */
const AT = { x: 13, y: UI_HEIGHT - 13, step: 13, column: 152 } as const;
/** Nos cantos de baixo do celular estão os polegares: ali as linhas ficam mais para cima, embaixo dos avisos */
const ABOVE = { x: 13, y: 78 } as const;
/** Três por coluna: até a sexta, todas ficam abaixo do piso em que ele anda, sem esconder ninguém */
function slot(i: number) {
  if (device() === 'touch') return { x: ABOVE.x, y: ABOVE.y + i * AT.step };
  const [column, row] = i < 6 ? [Math.floor(i / 3), i % 3] : [i % 2, i >> 1];
  return { x: AT.x + column * AT.column, y: AT.y - row * AT.step };
}
/** Quanto uma linha ainda falta andar, até a vaga dela, cai a um terço neste tempo (ms) */
const SETTLE = 70;
/** A viagem da placa até aqui; cumprida, quanto a linha ainda brilha e quanto leva para sumir (ms) */
const MS = { fly: 520, glow: 640, fall: 240 } as const;
/** As teclas batem tantas vezes ao chegar e sossegam */
const TURNS = 3;

interface Row {
  lesson: HudLesson;
  plate: LessonPlate;
  from: HudLesson['from'];
  /** Há quanto tempo está aqui e, se já foi cumprida, há quanto tempo (ms) */
  t: number;
  over: number | null;
  /** Onde está: escorre até a vaga nova quando some uma mais antiga */
  at: { x: number; y: number };
}

/** As lições à espera, no canto de baixo da tela */
export class LessonHud {
  private back: Phaser.GameObjects.Graphics;
  private rows = new Map<string, Row>();
  private act = 1;

  constructor(
    private scene: Phaser.Scene,
    private hud: Phaser.GameObjects.Layer,
  ) {
    this.back = scene.add.graphics();
    hud.add(this.back);
    // Trocou o teclado pelo controle, ou o contrário: as mesmas linhas, com as teclas de lá
    onDevice(scene, () => {
      for (const row of this.rows.values()) {
        row.plate.root.destroy();
        row.plate = this.draw(row.lesson);
        if (row.over !== null) row.plate.light();
      }
    });
  }

  private draw(lesson: HudLesson) {
    const plate = new LessonPlate(this.scene, lesson, this.act);
    this.hud.add(plate.root);
    return plate;
  }

  show(now: HudLessons | null) {
    const { rows } = this;
    if (!now) {
      for (const { plate } of rows.values()) plate.root.destroy();
      rows.clear();
      this.back.clear();
      return;
    }
    this.act = now.act;
    const waiting = new Set(now.list.map(({ id }) => id));
    for (const [id, row] of rows) {
      if (waiting.has(id) || row.over !== null) continue;
      row.over = 0;
      row.plate.light();
    }
    for (const lesson of now.list) {
      if (rows.has(lesson.id)) continue;
      rows.set(lesson.id, { lesson, plate: this.draw(lesson), from: lesson.from, t: 0, over: null, at: slot(rows.size) });
    }
  }

  update(delta: number) {
    const g = this.back.clear();
    const settle = 1 - Math.exp(-delta / SETTLE);
    let i = 0;
    for (const [id, row] of this.rows) {
      const { plate, from, at } = row;
      const to = slot(i);
      for (const axis of ['x', 'y'] as const) at[axis] = Math.abs(to[axis] - at[axis]) < 0.25 ? to[axis] : mix(at[axis], to[axis], settle);
      row.t += delta;
      // Vem de onde a placa estava, desdobrando-se no caminho; sem placa à vista, entra pela borda
      const k = smooth(clamp(row.t / MS.fly, 0, 1));
      let x = from ? mix(from.x, at.x, k) : at.x - 26 * (1 - k);
      const y = from ? mix(from.y, at.y, k) : at.y;
      let alpha = from ? 1 : k;
      if (row.over === null) plate.update(delta, TURNS);
      else {
        row.over += delta;
        const out = clamp((row.over - MS.glow) / MS.fall, 0, 1);
        if (out === 1) {
          plate.root.destroy();
          this.rows.delete(id);
          continue;
        }
        alpha *= 1 - out;
        x -= 12 * out;
      }
      i++;
      plate.fold(from ? k : 1);
      plate.root.setPosition(x, y).setAlpha(alpha);
      this.mark(g, row, x, y, alpha * k * k);
    }
  }

  /** A sombra atrás da linha e o losango dela: vazado enquanto espera, cheio quando cumprida, com um filete que corre por baixo */
  private mark(g: Phaser.GameObjects.Graphics, { plate, over }: Row, x: number, y: number, alpha: number) {
    shade(g, x - 10, x + plate.length, y, 0.62 * alpha);
    g.fillStyle(0x08060a, alpha);
    diamond(g, x - 6, y, 3);
    g.fillStyle(accentOf(this.act), alpha);
    diamond(g, x - 6, y, 2);
    if (over === null) {
      g.fillStyle(0x08060a, alpha);
      diamond(g, x - 6, y, 1);
    } else g.fillRect(x - 6, y + 6, (plate.length + 6) * smooth(clamp(over / 240, 0, 1)), 0.5);
  }
}
