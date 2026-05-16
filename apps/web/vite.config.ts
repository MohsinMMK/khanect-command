/// <reference types="vitest" />
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    exclude: ['src/phase12-smoke.test.ts', 'node_modules/**', 'dist/**'],
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://api:8000',
      '/ws': {
        target: 'ws://api:8000',
        ws: true,
      },
    },
  },
});
