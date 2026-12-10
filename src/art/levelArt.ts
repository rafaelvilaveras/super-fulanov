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

  // Alavanca 24×24: base de ferro e cabo inclinado (0 = desligada à esquerda, 1 = ligada à direita)
  sheet(scene, 'lever', 24, 24, 2, (c, f) => {
    const dir = f ? 1 : -1;
    for (let i = 0; i < 13; i++) {
      const x = 12 + Math.round(dir * i * 0.55);
      rect(c, '#221813', x - 2, 18 - i, 4, 1);
      rect(c, '#8a6a52', x - 1, 18 - i, 2, 1);
    }
    rect(c, f ? '#73eff7' : '#b13e53', 12 + dir * 7 - 2, 3, 5, 5); // pomo
    rect(c, '#221813', 4, 18, 16, 6);
    rect(c, '#4a3a33', 5, 19, 14, 4);
    rect(c, '#b08a5a', 6, 20, 2, 2);
    rect(c, '#b08a5a', 16, 20, 2, 2);
  });

  // Olho rúnico 28×28: disco de pedra com runas; 0 = olho vermelho aberto, 1 = fechado e aceso
  sheet(scene, 'rune', 28, 28, 2, (c, f) => {
    c.fillStyle = '#221813';
    c.beginPath();
    c.arc(14, 14, 13, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#4f3a2c';
    c.beginPath();
    c.arc(14, 14, 11, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = f ? '#73eff7' : '#8a6a52';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      rect(c, c.fillStyle as string, Math.round(14 + Math.cos(a) * 9) - 1, Math.round(14 + Math.sin(a) * 9) - 1, 2, 2);
    }
    if (f) {
      rect(c, '#73eff7', 8, 13, 12, 2);
    } else {
      c.fillStyle = '#e8e2d0';
      c.beginPath();
      c.ellipse(14, 14, 7, 4, 0, 0, Math.PI * 2);
      c.fill();
      rect(c, '#b13e53', 12, 11, 4, 6);
      rect(c, '#1a0607', 13, 12, 2, 4);
    }
  });

  // Chave 22×12 branca (a cor vem do tint)
  sheet(scene, 'key', 22, 12, 1, (c) => {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(6, 6, 4, 0, Math.PI * 2);
    c.stroke();
    rect(c, '#ffffff', 10, 5, 11, 2);
    rect(c, '#ffffff', 15, 7, 2, 3);
    rect(c, '#ffffff', 19, 7, 2, 4);
    rect(c, '#bbbbbb', 10, 6, 11, 1);
  });

  // Jump pad 32×12: base rebitada com setas que acendem
  sheet(scene, 'jumppad', 32, 12, 1, (c) => {
    rect(c, '#221813', 0, 6, 32, 6);
    rect(c, '#4a3a33', 1, 7, 30, 4);
    rect(c, '#b08a5a', 3, 8, 2, 2);
    rect(c, '#b08a5a', 27, 8, 2, 2);
    rect(c, '#2a6a70', 6, 4, 20, 3);
    for (let i = 0; i < 3; i++) {
      const x = 9 + i * 6;
      rect(c, '#73eff7', x, 3, 2, 1);
      rect(c, '#73eff7', x - 1, 4, 1, 1);
      rect(c, '#73eff7', x + 2, 4, 1, 1);
    }
  });

  // Gore
  // Manchas de sangue 10×10, brancas (a cor vem do tint de cada sangue): 4 formatos
  sheet(scene, 'splat', 10, 10, 4, (c, f) => {
    c.fillStyle = '#ffffff';
    const blobs = [
      [[5, 5, 3.5], [2, 3, 1.2], [8, 7, 1]],
      [[4, 6, 3], [7, 4, 2], [2, 2, 0.8]],
      [[5, 5, 2.5], [8, 5, 1.5], [1, 6, 1.2], [5, 1, 0.8]],
      [[5, 4, 4], [5, 8, 1.5]],
    ][f];
    for (const [x, y, r] of blobs) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  });
  // Pedaços 10×10: 0-2 carne, 3 osso, 4 costela, 5 olho (em cores próprias; o tint escurece pela cor do sangue)
  sheet(scene, 'gibs', 10, 10, 6, (c, f) => {
    const blob = (pts: number[][], fill: string, dark: string) => {
      c.fillStyle = dark;
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fill();
      c.fillStyle = fill;
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x * 0.8 + 1, y * 0.8 + 0.5) : c.moveTo(x * 0.8 + 1, y * 0.8 + 0.5)));
      c.closePath();
      c.fill();
    };
    if (f <= 2) {
      const shapes = [
        [[1, 3], [6, 1], [9, 5], [6, 9], [2, 8]],
        [[2, 1], [8, 2], [9, 7], [3, 9], [0, 5]],
        [[3, 2], [9, 3], [7, 8], [1, 7]],
      ];
      blob(shapes[f], '#c4626a', '#6a1a22');
      rect(c, '#e8a0a0', 4, 3, 2, 1);
    } else if (f === 3) {
      rect(c, '#a39a82', 1, 4, 8, 2);
      rect(c, '#d8cfb4', 1, 4, 8, 1);
      rect(c, '#d8cfb4', 0, 3, 2, 4);
      rect(c, '#d8cfb4', 8, 3, 2, 4);
    } else if (f === 4) {
      for (let i = 0; i < 3; i++) rect(c, '#d8cfb4', 2 + i * 3, 1 + i, 1, 7 - i);
      rect(c, '#a39a82', 1, 8, 8, 1);
    } else {
      c.fillStyle = '#e8e2d0';
      c.beginPath();
      c.arc(5, 5, 4, 0, Math.PI * 2);
      c.fill();
      rect(c, '#b13e53', 4, 3, 3, 3);
      rect(c, '#1a0607', 5, 4, 1, 1);
      rect(c, '#8a1018', 0, 6, 3, 1);
    }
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
