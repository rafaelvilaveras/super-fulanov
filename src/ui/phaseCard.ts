import type Phaser from 'phaser';
import { actOf, mapName } from '../data/rooms';
import { FITTINGS } from '../art/scenes';
import { KEY_COLORS } from '../entities/LevelProps';
import type { HudPhase } from './hud';
import { accentOf, type Screen } from './panel';
import { clock } from './PhaseMap';
import { INK, piece, PX, write } from './type';

const W = 78;

/** A fase em que se está: medalhão, nome, tempo, abates, segredos e as chaves em mãos. (x, y) = canto; 78 de largura */
export function phaseCard(scene: Phaser.Scene, x: number, y: number, { room, stats, keys }: HudPhase): Screen {
  const accent = accentOf(actOf(room));
  const cx = x + W / 2;
  const s = stats();
  const line = scene.add.graphics();
  line.fillStyle(INK.iron, 0.4).fillRect(x - 5, y + 6, 0.5, 88);
  const words = mapName(room).split(' ');
  // Nome em duas linhas: a última palavra embaixo
  const last = words.pop()!;
  const parts: Phaser.GameObjects.GameObject[] = [
    line,
    piece(scene, cx, y + 26, `medalhao-${room}`),
    write(scene, cx, y + 54, words.join(' '), { color: accent, align: 0.5 }),
    write(scene, cx, y + 62, last, { color: accent, align: 0.5 }),
  ];
  const rows: [string, string, boolean][] = [
    ['ampulheta', clock(s.timeMs), false],
    ['caveira', `${s.kills} / ${s.enemies}`, s.kills >= s.enemies],
    ['segredo', `${s.secrets} / ${s.totalSecrets}`, s.secrets >= s.totalSecrets],
  ];
  rows.forEach(([icon, text, full], i) => {
    const row = y + 74 + i * 9.5;
    parts.push(piece(scene, x + 17, row, icon), write(scene, x + 27, row, text, { color: full ? accent : INK.bone }));
  });
  keys().forEach((color, i) =>
    parts.push(
      scene.add
        .image(x + W - 8, y + 74 + i * 9.5, FITTINGS, 'key')
        .setScale(PX * 0.75)
        .setTint(KEY_COLORS[color]?.tint ?? 0xffffff),
    ),
  );
  return { destroy: () => parts.forEach((o) => o.destroy()) };
}
