import { useDevice } from './device';

// Leitura do controle (Gamepad API), uma vez por quadro. Os botões têm nome pelo lugar em que ficam, com as letras do Xbox: `a` é
// o de baixo, `b` o da direita, `x` o da esquerda e `y` o de cima, qualquer que seja o controle.

export type PadButton = 'a' | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'lt' | 'rt' | 'view' | 'menu' | 'l3' | 'r3' | 'up' | 'down' | 'left' | 'right';
/** O que está escrito nos botões dele */
export type PadFamily = 'xbox' | 'sony' | 'nintendo';

/** Um analógico: o rumo e quanto está empurrado (0 a 1, já sem a folga do meio) */
export interface Stick {
  x: number;
  y: number;
  force: number;
}
export const STILL: Stick = { x: 0, y: 0, force: 0 };

/** Ordem dos botões no mapeamento padrão, que os navegadores dão a quase todo controle */
const STANDARD: PadButton[] = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'l3', 'r3', 'up', 'down', 'left', 'right'];
/** Sem mapeamento (controles USB genéricos): a ordem mais comum, e a da Sony */
const RAW: Record<'sony' | 'other', PadButton[]> = {
  sony: ['x', 'a', 'b', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'l3', 'r3'],
  other: ['y', 'b', 'a', 'x', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'l3', 'r3'],
};
/** Folga do meio de cada analógico: o gasto não anda sozinho */
const DEAD = { left: 0.24, right: 0.28 } as const;
/** Gatilho apertado */
const PULL = 0.35;
/** Analógico empurrado mais que isto: ele pegou o controle */
const AWAKE = 0.5;
/** Direcional num eixo só (controles sem mapeamento): oito rumos a partir de cima, de 2/7 em 2/7 */
const HAT: PadButton[][] = [['up'], ['up', 'right'], ['right'], ['right', 'down'], ['down'], ['down', 'left'], ['left'], ['left', 'up']];

const familyOf = (id: string): PadFamily =>
  /xbox|xinput|045e/i.test(id)
    ? 'xbox'
    : /054c|playstation|dualshock|dualsense|wireless controller/i.test(id)
      ? 'sony'
      : /057e|nintendo|joy-con|pro controller/i.test(id)
        ? 'nintendo'
        : 'xbox';

/** Zona morta redonda: fora dela a força recomeça do zero */
function stick(x: number, y: number, dead: number): Stick {
  const reach = Math.hypot(x, y);
  if (reach <= dead) return STILL;
  return { x: x / reach, y: y / reach, force: Math.min(1, (reach - dead) / (0.94 - dead)) };
}

class Pads {
  left = STILL;
  right = STILL;
  family: PadFamily = 'xbox';
  /** Há um controle ligado */
  connected = false;
  private down = new Set<PadButton>();
  private was = new Set<PadButton>();
  /** Já estavam apertados quando o jogo voltou: só contam de novo depois de soltos */
  private hushed = new Set<PadButton>();
  /** O último em que mexeram, se há mais de um ligado */
  private index = -1;

  held(b: PadButton) {
    return this.down.has(b) && !this.hushed.has(b);
  }
  /** Apertado neste quadro */
  pressed(b: PadButton) {
    return this.held(b) && !this.was.has(b);
  }
  /** Os botões que fecharam um menu não valem no jogo até serem soltos */
  hush() {
    this.hushed = new Set(this.down);
  }

  /** Lê os controles; chamar uma vez por quadro */
  update() {
    const all = [...(navigator.getGamepads?.() ?? [])].filter((p) => !!p?.connected) as Gamepad[];
    this.connected = all.length > 0;
    this.was = this.down;
    if (!all.length) {
      if (this.down.size || this.left.force || this.right.force) this.rest();
      return;
    }
    const reads = all.map((pad) => ({ pad, ...this.read(pad) }));
    const busy = ({ down, left, right }: (typeof reads)[number]) => down.size > 0 || Math.max(left.force, right.force) > AWAKE;
    // Manda o de quem está jogando; parado, continua valendo o último
    const mine = reads.find(({ pad }) => pad.index === this.index);
    const pick = (mine && busy(mine) ? mine : reads.find(busy)) ?? mine ?? reads[0];
    this.index = pick.pad.index;
    this.family = familyOf(pick.pad.id);
    [this.down, this.left, this.right] = [pick.down, pick.left, pick.right];
    for (const b of this.hushed) if (!this.down.has(b)) this.hushed.delete(b);
    if (busy(pick)) useDevice('pad');
  }

  private rest() {
    this.down = new Set();
    this.hushed = new Set();
    this.left = this.right = STILL;
  }

  private read({ id, mapping, axes, buttons }: Gamepad) {
    const down = new Set<PadButton>();
    const standard = mapping === 'standard';
    const order = standard ? STANDARD : RAW[familyOf(id) === 'sony' ? 'sony' : 'other'];
    order.forEach((name, i) => {
      const b = buttons[i];
      if (b && (b.pressed || b.value > PULL)) down.add(name);
    });
    const at = (i: number) => axes[i] ?? 0;
    // Sem mapeamento, o segundo analógico costuma vir nos eixos 2 e 5, e o direcional no 9
    const [rx, ry] = standard || axes.length < 6 ? [at(2), at(3)] : [at(2), at(5)];
    if (!standard && axes.length > 9 && Math.abs(at(9)) <= 1) for (const name of HAT[Math.round((at(9) + 1) * 3.5) % 8]) down.add(name);
    return { down, left: stick(at(0), at(1), DEAD.left), right: stick(rx, ry, DEAD.right) };
  }
}

export const pads = new Pads();
