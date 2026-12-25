// Tela OPÇÕES (título e pausa): volumes, sangue, luz e a tela dos controles.
import type Phaser from 'phaser';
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
const toggle = (label: string, key: 'blood' | 'light', [on, off]: [string, string]): MenuItem => ({
  label,
  value: () => (getSetting(key) ? on : off),
  turn: () => setSetting(key, !getSetting(key)),
});

const LINE = 11;
const WIDTH = 158;
const size = (lines: number) => [WIDTH + 30, lines * LINE + 17] as const;
export const OPTIONS_SIZE = size(7);

/**
 * As opções num quadro com o canto em (x, y); `back` volta ao menu de onde vieram; `wide` = abriu ou fechou uma tela inteira;
 * `extra` = linhas só de quem abriu
 */
export function optionsScreen(
  scene: Phaser.Scene,
  x: number,
  y: number,
  act: number,
  back: () => void,
  { wide = () => {}, extra = [] }: { wide?: (on: boolean) => void; extra?: MenuItem[] } = {},
): Screen {
  const accent = accentOf(act);
  let parts: { destroy(): void }[] = [];
  const clear = () => {
    for (const o of parts) o.destroy();
    parts = [];
  };
  const main = (selected = 0) => {
    clear();
    wide(false);
    const items: MenuItem[] = [
      volume('GERAL', 'volMaster'),
      volume('MÚSICA', 'volMusic'),
      volume('EFEITOS', 'volSfx'),
      toggle('SANGUE', 'blood', ['LIGADO', 'DESLIGADO']),
      toggle('LUZ', 'light', ['COMPLETA', 'SIMPLES']),
      ...extra,
      { label: 'CONTROLES', action: controls },
      { label: 'VOLTAR', back: true, action: back },
    ];
    parts = [
      panel(scene, x, y, ...size(items.length), act),
      write(scene, x + 20, y + 7, 'OPÇÕES', { color: accent }),
      new Menu(scene, x + 20, y + 19, items, selected, { accent, line: LINE, width: WIDTH, escape: back }),
    ];
  };
  const controls = () => {
    clear();
    wide(true);
    parts = [controlsScreen(scene, act, () => main(5 + extra.length))];
  };
  main();
  return { destroy: clear };
}
