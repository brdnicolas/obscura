import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const BFF = process.env.BFF_URL ?? 'http://localhost:3100';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development the BFF runs separately; Vite forwards API calls to it.
    proxy: { '/api': BFF, '/auth': BFF, '/guest-api': BFF },
  },
  build: { sourcemap: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
