// Mapa de normais (luz por pixel do jogo, src/systems/PixelLight.ts): vermelho e verde = para onde a superfície aponta
// (x para a direita, y para baixo; 128 = de frente); azul = o que o pixel é (mesmos números de PLANE em
// src/art/lightShaders.ts).
export const PLANE = { wall: 0, mid: 1, ground: 2, front: 4, actor: 200, glass: 253, glow: 255 };

/** Direção de -1 a 1 → byte, em 11 degraus (poucos valores: o PNG cabe numa paleta) */
const STEPS = 10;
const level = (v) => Math.max(0, Math.min(255, Math.round((Math.round(((v + 1) / 2) * STEPS) / STEPS) * 255)));
export const normalColor = (nx, ny, plane) => (0xff000000 | (level(nx) << 16) | (level(ny) << 8) | plane) >>> 0;
