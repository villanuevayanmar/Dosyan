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
        dosbox: resolve(root, 'dosbox.html'),
        bgiLab: resolve(root, 'bgi-lab.html')
      }
    }
  },
  server: {
    proxy: {
      '/wccfiles.zip': {
        target: 'https://tyfkda.github.io',
        changeOrigin: true
      },
      '/dosyan-files/dwed': {
        target: 'https://raw.githubusercontent.com/DosWorld/dwed/main',
        changeOrigin: true,
        rewrite: path => path.slice('/dosyan-files/dwed'.length)
      },
      '/dosyan-files/small-c': {
        target: 'https://raw.githubusercontent.com/ZaneDubya/Small-C/master',
        changeOrigin: true,
        rewrite: path => path.slice('/dosyan-files/small-c'.length)
      },
      '/jsdos-runtime': {
        target: 'https://js-dos.com/v7/build/releases/latest/js-dos',
        changeOrigin: true,
        rewrite: path => path.slice('/jsdos-runtime'.length)
      }
    }
  }
});
