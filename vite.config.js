import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  base: '/',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    sourcemap: false,
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        dosbox: resolve(root, 'dosbox.html')
      }
    }
  },
  server: {
    proxy: {
      '/wccfiles.zip': {
        target: 'https://tyfkda.github.io',
        changeOrigin: true
      },
      '/jsdos-runtime': {
        target: 'https://js-dos.com/v7/build/releases/latest/js-dos',
        changeOrigin: true,
        rewrite: path => path.replace(/^\\/jsdos-runtime/, '')
      }
    }
  }
});
