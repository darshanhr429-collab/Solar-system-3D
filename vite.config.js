import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1500,
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        en: resolve(__dirname, 'en/index.html'),
      },
    },
  },
  server: {
    host: true,
    allowedHosts: ['solar-system-3d-zb42.onrender.com'],
  },
  preview: {
    host: true,
    allowedHosts: ['solar-system-3d-zb42.onrender.com'],
  },
});
