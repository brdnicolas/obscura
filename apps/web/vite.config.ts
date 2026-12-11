import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const BFF = process.env.BFF_URL ?? 'http://localhost:3100';

/** Offline: what the service worker may answer from cache, and how. See ADR 0013. */
const THUMBNAILS = 'obscura-thumbnails';
const LIBRARY = 'obscura-library';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Obscura',
        short_name: 'Obscura',
        description: 'Vos photos Immich, en sombre et en grand.',
        lang: 'fr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#000000',
        theme_color: '#000000',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The app shell: every built file, so the app opens without a network.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: '/index.html',
        // The BFF's own routes are never the SPA shell.
        navigateFallbackDenylist: [/^\/api\//, /^\/auth\//, /^\/guest-api\//, /^\/healthz/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Grid thumbnails the owner has seen: kept for offline browsing, oldest dropped first.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && /^\/api\/assets\/[^/]+\/thumbnail$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: THUMBNAILS,
              expiration: { maxEntries: 3000, maxAgeSeconds: 30 * 86_400, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Months, their contents and the album list, so pages can be drawn offline from what was seen.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin &&
              (/^\/api\/timeline\/buckets?$/.test(url.pathname) || url.pathname === '/api/albums'),
            handler: 'NetworkFirst',
            options: {
              cacheName: LIBRARY,
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 400, maxAgeSeconds: 30 * 86_400 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Offline, the last known session lets the shell open instead of the login page.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname === '/auth/session',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'obscura-session',
              networkTimeoutSeconds: 4,
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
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
