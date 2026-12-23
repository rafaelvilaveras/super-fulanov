// Submenu OPÇÕES (título e pausa): volumes, sangue e luz.
import { applyVolumes } from '../systems/Audio';
import { bloodLabel, getSetting, lightLabel, setSetting, toggleBlood, toggleLight, VOLUME_MAX, type VolumeKey } from '../systems/Settings';
import Phaser from 'phaser';
import { CONTROLS_TABLE } from './controls';
import { Menu, TEXT_STYLE, type MenuItem } from './Menu';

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

/**
 * Tela CONTROLES: a tabela de teclas e VOLTAR. Devolve o Menu (destruir o menu também apaga a tabela),
 * para a cena guardar no lugar do menu atual.
 */
export function controlsScreen(scene: Phaser.Scene, cx: number, back: () => void): Menu {
  const style = { ...TEXT_STYLE, fontSize: '7px', strokeThickness: 2 };
  const top = 30;
  const texts = [
    scene.add.text(cx, 16, 'CONTROLES', { ...TEXT_STYLE, fontSize: '10px', color: '#ffcd75' }).setOrigin(0.5),
    ...CONTROLS_TABLE.flatMap(([action, keys], i) => [
      scene.add.text(cx - 6, top + i * 10, action, { ...style, color: '#94b0c2' }).setOrigin(1, 0),
      scene.add.text(cx + 6, top + i * 10, keys, { ...style, color: '#f4f4f4' }).setOrigin(0, 0),
    ]),
  ];
  const menu = new Menu(scene, cx, top + CONTROLS_TABLE.length * 10 + 12, [{ label: 'VOLTAR', back: true, action: () => back() }]);
  const destroy = menu.destroy.bind(menu);
  menu.destroy = () => {
    texts.forEach((t) => t.destroy());
    destroy();
  };
  return menu;
}

/** Itens do submenu; `back` volta ao menu de onde veio; `controls` abre a tela CONTROLES */
export function optionsItems(back: () => void, controls?: () => void): MenuItem[] {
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
    {
      label: lightLabel(),
      action: () => toggleLight(),
      adjust: () => {
        toggleLight();
        return lightLabel();
      },
    },
    ...(controls ? [{ label: 'CONTROLES', action: controls }] : []),
    { label: 'VOLTAR', back: true, action: back },
  ];
}
