// Submenu OPÇÕES (título e pausa): volumes e sangue.
import { applyVolumes } from '../systems/Audio';
import { bloodLabel, getSetting, setSetting, toggleBlood, VOLUME_MAX, type VolumeKey } from '../systems/Settings';
import type { MenuItem } from './Menu';

const bar = (v: number) => '■'.repeat(v) + '□'.repeat(VOLUME_MAX - v);

function volumeItem(name: string, key: VolumeKey): MenuItem {
  const prefix = name.padEnd(8);
  const label = () => `${prefix}${bar(getSetting(key))}`;
  const set = (value: number) => {
    setSetting(key, Math.min(VOLUME_MAX, Math.max(0, value)));
    applyVolumes();
    return label();
  };
  const adjust = (dir: -1 | 1) => set(getSetting(key) + dir);
  return {
    label: label(),
    action: () => adjust(1),
    adjust,
    slider: { prefix, cells: VOLUME_MAX, get: () => getSetting(key), set },
  };
}

/** Itens do submenu; `back` volta ao menu de onde veio */
export function optionsItems(back: () => void): MenuItem[] {
  return [
    volumeItem('GERAL', 'volMaster'),
    volumeItem('MÚSICA', 'volMusic'),
    volumeItem('EFEITOS', 'volSfx'),
    {
      label: bloodLabel(),
      action: () => toggleBlood(),
      adjust: () => {
        toggleBlood();
        return bloodLabel();
      },
    },
    { label: 'VOLTAR', action: back },
  ];
}
