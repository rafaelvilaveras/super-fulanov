import type Phaser from 'phaser';
import { UI_WIDTH } from '../config';
import { type Device, device, HANDHELD } from '../controls/device';
import { keycaps, keysWidth, layKeys } from './keycaps';
import { Menu } from './Menu';
import { accentOf, dim, heading, panel, type Screen } from './panel';
import { INK, write } from './type';

type Rows = [action: string, keys: string][];
interface Page {
  name: string;
  move: Rows;
  fight: Rows;
  note?: string;
}
const AUTO = 'A mira automática vai no inimigo mais perto; liga e desliga em OPÇÕES';

// Comandos do jogo (iguais na campanha, no treino e na arena), por aparelho. Em cada linha, a ação e as teclas (keycaps.ts)
const PAGES: Record<Device, Page> = {
  mouse: {
    name: 'TECLADO E MOUSE',
    move: [
      ['Mover', 'A D'],
      ['Pular', 'W ou ESPAÇO'],
      ['Pulo duplo', 'no ar, ESPAÇO'],
      ['Agachar', 'S'],
      ['Descer da viga', 'S + ESPAÇO'],
      ['Nadar', 'ESPAÇO'],
      ['Investida (Ato 2)', 'SHIFT ou C'],
      ['Pausa', 'ESC'],
      ['Mapa e som', 'M e N'],
    ],
    fight: [
      ['Mirar e atacar', 'rato-esq'],
      ['Trocar de arma', '1 – 0 Q E ou rato-roda'],
      ['Golpe forte (Ato 2)', 'segurar rato-esq'],
      ['Cravar (Ato 2)', 'no ar, para baixo, rato-esq'],
      ['Aparar (Ato 2)', 'um toque: rato-dir ou L'],
      ['Braço (Ato 2)', 'segurar rato-dir'],
      ['Placar (PvP)', 'TAB'],
      ['Treino: equipamento', 'T R F'],
      ['Console de cheats', "' aspas"],
    ],
  },
  pad: {
    name: 'CONTROLE',
    move: [
      ['Mover', 'pad-anda ou pad-cruz'],
      ['Pular', 'pad-a'],
      ['Pulo duplo', 'no ar, pad-a'],
      ['Agachar', 'pad-baixo'],
      ['Descer da viga', 'pad-baixo + pad-a'],
      ['Nadar', 'pad-a'],
      ['Investida (Ato 2)', 'pad-b'],
      ['Pausa', 'pad-menu'],
      ['Mapa', 'pad-view ou pad-r3'],
    ],
    fight: [
      ['Atacar', 'pad-rt ou pad-x'],
      ['Mirar', 'pad-mira'],
      ['Trocar de arma', 'pad-rb'],
      ['Escolher a arma', 'segurar pad-rb'],
      ['Golpe forte (Ato 2)', 'segurar pad-rt'],
      ['Cravar (Ato 2)', 'no ar, pad-baixo + pad-rt'],
      ['Aparar (Ato 2)', 'um toque: pad-lt ou pad-y'],
      ['Braço; trocar a forma', 'segurar pad-lt ; pad-lb'],
      ['Placar (PvP)', 'segurar pad-view'],
    ],
    note: AUTO,
  },
  touch: {
    name: 'CELULAR',
    move: [
      ['Mover', 'dedo-anda'],
      ['Pular', 'dedo-pula ou dedo-cima'],
      ['Pulo duplo', 'no ar, dedo-pula'],
      ['Agachar', 'dedo-baixo'],
      ['Descer da viga', 'dedo-baixo + dedo-pula'],
      ['Nadar', 'dedo-pula'],
      ['Investida (Ato 2)', 'dedo-investida'],
      ['Pausa', 'dedo-pausa'],
      ['Mapa', 'toque no minimapa'],
    ],
    fight: [
      ['Atacar', 'dedo-ataca-1'],
      ['Mirar', 'arrastar dedo-ataca-1'],
      ['Trocar de arma', 'dedo-troca'],
      ['Escolher a arma', 'segurar dedo-troca'],
      ['Golpe forte (Ato 2)', 'segurar dedo-ataca-2'],
      ['Cravar (Ato 2)', 'no ar, dedo-baixo + dedo-ataca-2'],
      ['Aparar (Ato 2)', 'um toque: dedo-braco'],
      ['Braço (Ato 2)', 'segurar dedo-braco'],
      ['Placar (PvP)', 'segurar o relógio'],
    ],
    note: AUTO,
  },
};

/** Primeira linha e distância entre elas */
const ROW = { y: 47, step: 11.5 } as const;

/** As teclas de uma linha, acabando em x = `right` */
function keys(scene: Phaser.Scene, right: number, y: number, text: string) {
  const caps = keycaps(scene, text);
  layKeys(caps, right - keysWidth(caps), y);
  return caps.flatMap(({ objects }) => objects);
}

/** Tela CONTROLES, em OPÇÕES: abre no aparelho em uso, e a linha MOSTRAR troca de um para outro */
export function controlsScreen(scene: Phaser.Scene, act: number, back: () => void): Screen {
  const accent = accentOf(act);
  const pages: Device[] = HANDHELD || device() === 'touch' ? ['touch', 'pad', 'mouse'] : ['mouse', 'pad'];
  let on = device();
  let page: Phaser.GameObjects.GameObject[] = [];
  const frame = [dim(scene, 0.62), panel(scene, 12, 25, UI_WIDTH - 24, 131, act), heading(scene, UI_WIDTH / 2, 12, 'CONTROLES', act, 90)];
  const draw = () => {
    for (const o of page) o.destroy();
    const { move, fight, note } = PAGES[on];
    page = note ? [write(scene, UI_WIDTH / 2, 150, note, { color: INK.dim, align: 0.5 })] : [];
    for (const [title, rows, left, right] of [
      ['MOVIMENTO', move, 20, 152],
      ['COMBATE', fight, 168, 300],
    ] as const) {
      page.push(write(scene, left, 35, title, { color: accent }));
      rows.forEach(([action, text], i) => {
        const y = ROW.y + i * ROW.step;
        const line = scene.add.graphics();
        line.fillStyle(INK.iron, 0.28).fillRect(left, y + 5.5, right - left, 0.5);
        page.push(line, write(scene, left, y, action, { color: INK.dim }), ...keys(scene, right, y, text));
      });
    }
  };
  draw();
  const turn = (dir: -1 | 1) => {
    on = pages[(pages.indexOf(on) + dir + pages.length) % pages.length];
    draw();
  };
  const menu = new Menu(
    scene,
    UI_WIDTH / 2,
    163,
    [
      { label: 'MOSTRAR', value: () => PAGES[on].name, turn },
      { label: 'VOLTAR', back: true, action: back },
    ],
    1,
    { accent, align: 0.5, line: 11, width: 170, escape: back },
  );
  return {
    destroy() {
      menu.destroy();
      for (const o of [...frame, ...page]) o.destroy();
    },
  };
}
