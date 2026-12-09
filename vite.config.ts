import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { lanRelay } from './scripts/vite-lan-relay.ts';

// Versão do jogo (package.json) e commit do build, mostrados no título e na pausa
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
let commit = '';
try {
  commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
} catch {
  // fora de um repositório git: só a versão
}

export default defineConfig({
  base: './',
  plugins: [lanRelay()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(commit),
  },
  build: {
    chunkSizeWarningLimit: 1600, // Phaser é grande; evita aviso inútil
  },
});
