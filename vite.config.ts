import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
  },
  build: {
    sourcemap: false,
  },
  test: {
    include: ['test/**/*.test.js'],
  },
});
