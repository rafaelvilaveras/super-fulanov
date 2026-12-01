import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1600, // Phaser é grande; evita aviso inútil
  },
});
