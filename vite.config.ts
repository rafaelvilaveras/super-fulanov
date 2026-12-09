import { defineConfig } from 'vite';
import { lanRelay } from './scripts/vite-lan-relay.ts';

export default defineConfig({
  base: './',
  plugins: [lanRelay()],
  build: {
    chunkSizeWarningLimit: 1600, // Phaser é grande; evita aviso inútil
  },
});
