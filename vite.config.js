import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    sourcemap: false
  },
  server: {
    proxy: {
      '/wccfiles.zip': {
        target: 'https://tyfkda.github.io',
        changeOrigin: true
      }
    }
  }
});
