import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// `pnpm --filter @obscura/web pwa-assets` regenerates the icons from pwa/icon-source.svg (it writes next to the source: move them to public/).
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // Black everywhere: an opaque icon on iOS, the same mark on Android's maskable shape.
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: '#000000' } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#000000' } },
  },
  images: ['pwa/icon-source.svg'],
});
