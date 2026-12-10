import { defineConfig } from 'vite';

// Relative paths so the game works on GitHub Pages under /dungeon-in-a-backpack/
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
});
