import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  // GitHub Pages serves the site from https://yousif-iq.github.io/Sudo-Iraq-/
  base: command === 'build' ? '/Sudo-Iraq-/' : '/',
  build: {
    target: 'es2020',
    // three.js lives in its own lazily imported chunk (src/hero/experience.js), so ~500 kB there is expected.
    chunkSizeWarningLimit: 600,
  },
}));
