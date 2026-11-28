// Local dev/build helper only: the entry itself is the static folder game/. Vite serves that
// folder as the site root. The game ships as classic scripts plus a vendored three.js, so the
// build's HTML pass cannot bundle them; the plugin below copies game/ verbatim over dist/ after
// the pass, which keeps dist/ a byte-for-byte playable copy of the entry.
import { cpSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

function copyStaticGame(): Plugin {
  let outDir = '';
  return {
    name: 'rimfall-copy-static-game',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      rmSync(resolve(outDir, 'assets'), { recursive: true, force: true });
      cpSync(resolve('game'), outDir, { recursive: true });
    },
  };
}

export default defineConfig({
  root: 'game',
  publicDir: false,
  plugins: [copyStaticGame()],
  server: {
    port: 8080,
    open: true,
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2020',
  },
});
