import { publishedFoundations } from './scripts/foundation-review.ts'
import { labDescriptor } from './scripts/lab-pack.ts'
import { mockDescriptor } from './scripts/mock-pack.ts'
import { statSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

/** Private packs a build may list, by id. */
function privatePacks(ids: string | undefined) {
  const known = { lab: labDescriptor, mock: mockDescriptor }
  return (ids ?? '').split(',').filter(Boolean).map((id) => {
    if (!(id in known)) throw new Error(`Unknown private pack ${id}`)
    return known[id as keyof typeof known]
  })
}

// The one-time relaunch (src/cutover/) is in every build but the preview, so `npm run build` is what a release ships.
// The test fixture runs in one marked browser tab. LINGO_R12_RECOVERY=1 makes the read-only recovery build of either.
const port = process.env.LINGO_R12_PORT
const token = process.env.LINGO_R12_TOKEN
if ((port || token) && (!port || !/^[1-9]\d{3,4}$/.test(port) || Number(port) > 65535 || !token || !/^[a-f0-9]{32}$/.test(token))) {
  throw new Error('R12 requires a dedicated loopback port and disposable fixture token')
}
const fixture = port && token ? { origin: `http://127.0.0.1:${port}`, token } : null
/** A private preview of the learning loop (npm run build:loop, src/preview.ts). Its icon must not look like the real app. */
const preview = !fixture && process.env.LINGO_LOOP === '1'
const cutover = !preview
const recovery = process.env.LINGO_R12_RECOVERY === '1'
if (recovery && !cutover) throw new Error('The preview has no recovery build')
const appName = fixture ? 'Lingo R12 Fixture' : preview ? 'Lingo Preview' : 'Lingo Lite'

export default defineConfig({
  envDir: false,
  build: {
    // Never dist for a test build: that is what a release ships.
    ...(fixture && { outDir: '.cache/r12-fixture-dist', emptyOutDir: true }),
    rollupOptions: {
      // The app, and the landing page new visitors see first (src/welcome/).
      input: { app: resolve('index.html'), welcome: resolve('welcome/index.html') },
    },
  },
  define: {
    __FOUNDATION_TERMS__: JSON.stringify(publishedFoundations()),
    // Downloadable language packs. Production lists none (Korean is built in); a private test build lists synthetic ones:
    // Lab and Mock with LINGO_PRIVATE_PACKS=lab,mock (npm run build:packs). The packs' files are never part of any build.
    __PRIVATE_PACKS__: JSON.stringify(privatePacks(process.env.LINGO_PRIVATE_PACKS)),
    // The learning loop (src/path/) is in every build. Scripts that load the app's modules without Vite have no flag.
    __LEARNING_LOOP__: true,
    __R12_ENABLED__: cutover,
    __R12_RECOVERY__: recovery,
    __R12_FIXTURE__: JSON.stringify(fixture),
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
        name: appName,
        short_name: appName,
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
        // The relaunch must replace an old copy that is still open; the preview waits (R01A).
        ...(cutover && { skipWaiting: true, clientsClaim: true }),
        // Precache everything, including every Clip, so the app works fully offline after the first load.
        // Of the fonts only the app's own two: the landing's other alphabets are never needed.
        globPatterns: ['**/*.{js,css,html,svg,png,mp3,webmanifest}', 'assets/{onest-latin-wght,barlow-semi-condensed-latin-600}-normal-*.woff2'],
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
