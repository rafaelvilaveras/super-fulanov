// Tela OPÇÕES (título e pausa): volumes, sangue, luz, a mira automática, a tela cheia do celular e a tela dos controles.
import type Phaser from 'phaser';
import { device, onDevice } from '../controls/device';
import { pads } from '../controls/pads';
import { canFill, fill, isFull } from '../controls/phone';
import { applyVolumes } from '../systems/Audio';
import { getSetting, setSetting, VOLUME_MAX, type VolumeKey } from '../systems/Settings';
import { controlsScreen } from './controls';
import { Menu, type MenuItem } from './Menu';
import { accentOf, panel, type Screen } from './panel';
import { write } from './type';

const volume = (label: string, key: VolumeKey): MenuItem => ({
  label,
  slider: {
    cells: VOLUME_MAX,
    get: () => getSetting(key),
    set: (value) => {
      setSetting(key, value);
      applyVolumes();
    },
  },
});
const toggle = (label: string, key: 'blood' | 'light' | 'autoAim', [on, off]: [string, string]): MenuItem => ({
  label,
  value: () => (getSetting(key) ? on : off),
  turn: () => setSetting(key, !getSetting(key)),
});

const LINE = 11;
const WIDTH = 158;

interface Look {
  /** Canto do quadro, que tem este tamanho */
  at: (w: number, h: number) => readonly [x: number, y: number];
  act: number;
  /** Abriu ou fechou uma tela inteira (ou o quadro mudou de lugar): `top` = onde ele começa, 0 na tela inteira */
  moved?: (top: number) => void;
  /** Linhas só de quem abriu */
  extra?: MenuItem[];
}

/** As opções num quadro; `back` volta ao menu de onde vieram */
export function optionsScreen(scene: Phaser.Scene, back: () => void, { at, act, moved = () => {}, extra = [] }: Look): Screen {
  const accent = accentOf(act);
  let parts: { destroy(): void }[] = [];
  let menu: Menu | null = null;
  const clear = () => {
    for (const o of parts) o.destroy();
    parts = [];
    menu = null;
  };
  /** As linhas de agora: a mira automática só existe para quem joga sem mouse; a tela cheia, no celular */
  const lines = (): MenuItem[] => [
    volume('GERAL', 'volMaster'),
    volume('MÚSICA', 'volMusic'),
    volume('EFEITOS', 'volSfx'),
    toggle('SANGUE', 'blood', ['LIGADO', 'DESLIGADO']),
    toggle('LUZ', 'light', ['COMPLETA', 'SIMPLES']),
    ...(pads.connected || device() !== 'mouse' ? [toggle('MIRA AUTOMÁTICA', 'autoAim', ['LIGADA', 'DESLIGADA'])] : []),
    // O navegador leva um instante para trocar
    ...(canFill()
      ? [{ label: 'TELA CHEIA', value: () => (isFull() ? 'LIGADA' : 'DESLIGADA'), turn: () => void fill(!isFull()).then(() => menu?.refresh()) }]
      : []),
    ...extra,
    { label: 'CONTROLES', action: controls },
    { label: 'VOLTAR', back: true, action: back },
  ];
  const main = (selected?: string) => {
    clear();
    const items = lines();
    const [w, h] = [WIDTH + 30, items.length * LINE + 17];
    const [x, y] = at(w, h);
    moved(y);
    const index = items.findIndex(({ label }) => label === selected);
    parts = [panel(scene, x, y, w, h, act), write(scene, x + 20, y + 7, 'OPÇÕES', { color: accent })];
    menu = new Menu(scene, x + 20, y + 19, items, index, { accent, line: LINE, width: WIDTH, escape: back });
    parts.push(menu);
  };
  const controls = () => {
    clear();
    moved(0);
    parts = [controlsScreen(scene, act, () => main('CONTROLES'))];
  };
  main();
  // Ligou um controle ou tocou na tela: a linha da mira automática aparece
  const off = onDevice(scene, () => menu && main(menu.label));
  return {
    destroy() {
      off();
      clear();
    },
  };
}
