import type Phaser from 'phaser';
import { hasNormals } from './sprites';

// Camadas dos personagens: o corpo vem nas folhas de sempre; braços e armas vêm em atlas, desenhados em 19 ângulos de
// mira (-90° a 90°) e presos no ombro. Quem monta é o entities/ArmRig.ts; os dados saem de scripts/gen-sprites.mjs.

/** Lugar de um quadro no atlas: [x, y, largura, altura, apoio x, apoio y]; o apoio é o ombro */
type Place = [number, number, number, number, number, number];

interface RigData {
  /** Ombro de perto em cada quadro do corpo, a partir dos pés (por folha) */
  shoulders: Record<string, [number, number][]>;
  /** Braço de perto e o de longe (um por lugar da mão de apoio), por folha */
  arms: Record<string, { atlas: string; near: Place[]; far: Place[][] }>;
  /** Arma em punho, por textura (weaponTexture): hold = lugar da mão de apoio; tip = boca do cano a partir do cabo */
  guns: Record<string, { atlas: string; frames: Place[]; hold: number; tip: [number, number] }>;
}

const ATLASES = [
  ...['soldado', 'fulanov-b', 'fulanov', 'cacador', 'templario', 'bastiao'].map((family) => `arms-${family}`),
  ...['weapon', 'magic', 'marine'].map((set) => `guns-${set}`),
];
/** Do ombro ao centro do giro, e do centro ao cabo da arma (gira com a mira): iguais a GRIP em scripts/art/figures.mjs */
const STILL = [3.4, 0.6];
const TURN = [5, 2.4];

export function loadRig(scene: Phaser.Scene) {
  scene.load.json('rig', 'assets/sprites/rig.json');
  for (const key of ATLASES) for (const name of layersOf(key)) scene.load.image(name, `assets/sprites/${name}.png`);
}
const data = (scene: Phaser.Scene) => scene.cache.json.get('rig') as RigData;
/** Um atlas e, se houver, o das normais (mesmos quadros) */
const layersOf = (atlas: string) => (hasNormals(atlas) ? [atlas, `${atlas}-n`] : [atlas]);

/** Recorta os atlas em quadros com o apoio no ombro. Chamar uma vez, depois do carregamento. */
export function createRigFrames(scene: Phaser.Scene) {
  const { arms, guns } = data(scene);
  const add = (atlas: string, name: string, [x, y, w, h, ox, oy]: Place) => {
    for (const layer of layersOf(atlas)) {
      const frame = scene.textures.get(layer).add(name, 0, x, y, w, h);
      if (!frame) continue;
      // Com pivô próprio, setFrame acerta a origem e o espelhamento gira em volta do ombro
      frame.customPivot = true;
      frame.pivotX = ox / w;
      frame.pivotY = oy / h;
    }
  };
  for (const [sheet, { atlas, near, far }] of Object.entries(arms)) {
    near.forEach((p, a) => add(atlas, nearFrame(sheet, a), p));
    far.forEach((list, hold) => list.forEach((p, a) => add(atlas, farFrame(sheet, hold, a), p)));
  }
  for (const [gun, { atlas, frames }] of Object.entries(guns)) frames.forEach((p, a) => add(atlas, gunFrame(gun, a), p));
}
export const nearFrame = (sheet: string, angle: number) => `${sheet}/perto/${angle}`;
export const farFrame = (sheet: string, hold: number, angle: number) => `${sheet}/longe${hold}/${angle}`;
export const gunFrame = (gun: string, angle: number) => `${gun}/${angle}`;

export const armsOf = (scene: Phaser.Scene, sheet: string) => data(scene).arms[sheet];
export const gunOf = (scene: Phaser.Scene, gun: string) => data(scene).guns[gun];
export const shoulderOf = (scene: Phaser.Scene, sheet: string, frame: number): [number, number] => data(scene).shoulders[sheet]?.[frame] ?? [0, -33];

/** Mira (radianos) → ângulo relativo ao lado para onde o corpo olha: 0 = para a frente, negativo = para cima */
export const relativeAim = (aim: number, facing: 1 | -1) =>
  facing > 0 ? Math.atan2(Math.sin(aim), Math.cos(aim)) : Math.atan2(Math.sin(aim), -Math.cos(aim));
/** Índice do desenho mais perto desse ângulo (0 = -90°, 9 = reto, 18 = 90°) */
export const angleIndex = (relative: number) => Math.min(18, Math.max(0, Math.round((relative * 18) / Math.PI) + 9));
/** Um ponto da arma (a partir do cabo) no ângulo desenhado, a partir do ombro (corpo olhando para a direita) */
export function gunPoint(angle: number, [x, y]: readonly [number, number]): [number, number] {
  const a = ((angle - 9) * Math.PI) / 18;
  const [px, py] = [TURN[0] + x, TURN[1] + y];
  return [STILL[0] + Math.cos(a) * px - Math.sin(a) * py, STILL[1] + Math.sin(a) * px + Math.cos(a) * py];
}
