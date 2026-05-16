/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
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
