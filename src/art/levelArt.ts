import Phaser from 'phaser';

// Texturas das mecânicas de nível, desenhadas em canvas no Boot (escala real do mundo: tile = 32 px).

type Ctx = CanvasRenderingContext2D;

/** Cria uma folha com `frames` quadros w×h, cada um desenhado por `draw(ctx, frame)` com a origem no canto do quadro */
function sheet(scene: Phaser.Scene, key: string, w: number, h: number, frames: number, draw: (c: Ctx, f: number) => void) {
  const tex = scene.textures.createCanvas(key, w * frames, h)!;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  for (let f = 0; f < frames; f++) {
    ctx.save();
    ctx.translate(f * w, 0);
    draw(ctx, f);
    ctx.restore();
    tex.add(f, 0, f * w, 0, w, h);
  }
  tex.refresh();
}

const rect = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};

export function makeLevelTextures(scene: Phaser.Scene) {
  // Parede de coral (Ato 2) 32×32: rocha escura tomada por galhos de coral e pólipos claros; a investida quebra
  sheet(scene, 'coral-wall', 32, 32, 1, (c) => {
    rect(c, '#1e2a28', 0, 0, 32, 32);
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let i = 0; i < 40; i++) rect(c, rnd() < 0.5 ? '#2a3a36' : '#141e1c', Math.floor(rnd() * 31), Math.floor(rnd() * 31), 2, 2);
    const branch = (x: number, y: number, len: number, dx: number) => {
      for (let k = 0; k < len; k++) {
        const px = Math.round(x + dx * k * 0.5 + Math.sin(k * 0.8 + x) * 1.2);
        const py = y - k;
        rect(c, '#7a2a28', px - 1, py, 3, 1);
        rect(c, '#c8604e', px, py, 1, 1);
        if (k % 4 === 3) rect(c, '#e88a74', px + (k % 8 === 3 ? 1 : -1), py, 1, 1);
      }
      rect(c, '#f0d8c8', Math.round(x + dx * len * 0.5), y - len, 1, 1);
    };
    branch(5, 31, 18, -0.6);
    branch(9, 30, 24, 0.4);
    branch(16, 31, 14, 0.9);
    branch(22, 31, 26, -0.3);
    branch(27, 29, 16, 0.5);
    for (let i = 0; i < 6; i++) rect(c, '#dcd6e4', Math.floor(rnd() * 30) + 1, Math.floor(rnd() * 20) + 10, 1, 1);
  });

  // Brilho radial (luz das tochas, aura de itens): branco no centro, some na borda
  const size = 128;
  const glow = scene.textures.createCanvas('glow', size, size)!;
  const g = glow.getContext();
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  glow.refresh();

  // Luz que apaga a escuridão (Lighting): gradiente mais suave, sem núcleo duro
  const light = scene.textures.createCanvas('light', size, size)!;
  const l = light.getContext();
  const lg = l.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  lg.addColorStop(0, 'rgba(255,255,255,1)');
  lg.addColorStop(0.45, 'rgba(255,255,255,0.8)');
  lg.addColorStop(0.75, 'rgba(255,255,255,0.3)');
  lg.addColorStop(1, 'rgba(255,255,255,0)');
  l.fillStyle = lg;
  l.fillRect(0, 0, size, size);
  light.refresh();
}
