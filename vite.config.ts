import { publishedFoundations } from './scripts/foundation-review.ts'
import { labDescriptor } from './scripts/lab-pack.ts'
import { statSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

/** Private packs a build may list, by id. */
function privatePacks(ids: string | undefined) {
  const known = { lab: labDescriptor }
  return (ids ?? '').split(',').filter(Boolean).map((id) => {
    if (!(id in known)) throw new Error(`Unknown private pack ${id}`)
    return known[id as keyof typeof known]
  })
}

export default defineConfig({
  envDir: false,
  build: {
    rollupOptions: {
      // The app, and the landing page new visitors see first (src/welcome/).
      input: { app: resolve('index.html'), welcome: resolve('welcome/index.html') },
    },
  },
  define: {
    __FOUNDATION_TERMS__: JSON.stringify(publishedFoundations()),
    // Downloadable language packs. Production lists none (Korean is built in); a private test build lists the Lab pack
    // with LINGO_PRIVATE_PACKS=lab (npm run build:packs). The pack's files are never part of any build.
    __PRIVATE_PACKS__: JSON.stringify(privatePacks(process.env.LINGO_PRIVATE_PACKS)),
    // The Echo lab shows the speech engine's size before it downloads it (src/echo/store.ts).
    __ECHO_ENGINE_BYTES__: statSync('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.wasm').size,
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // The app registers the service worker itself (src/main.tsx), so the landing page doesn't start precaching the
      // app and every Clip for someone who is only looking.
      injectRegister: false,
      includeAssets: ['favicon.ico', 'flap.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Lingo Lite',
        short_name: 'Lingo Lite',
        description: 'The few hundred Korean expressions a traveller actually needs.',
        // The landing-aligned palette (src/styles.css). The icons are drawn by scripts/icons.mjs.
        theme_color: '#eef2fb',
        background_color: '#eef2fb',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        icons: [
          { src: 'flap-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'flap-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'flap-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache everything, including every Clip, so the app works fully offline after the first load.
        globPatterns: ['**/*.{js,css,html,svg,png,mp3,webmanifest}'],
        // Echo's model and engine are downloaded only when the learner turns Echo on (ADR 0004).
        // A language pack other than Korean is never precached: it downloads on request into its own cache.
        globIgnores: ['models/**', '**/*.wasm', '**/*.onnx', 'packs/**'],
        // Serves those packs from their caches, offline too (public/pack-sw.js).
        importScripts: ['pack-sw.js'],
        navigateFallbackDenylist: [/^\/welcome/],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
  },
})
