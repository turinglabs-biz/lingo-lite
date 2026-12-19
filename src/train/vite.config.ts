import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { audioFiles } from './content.ts'
import { base } from './offline.ts'

// Separate, opt-in artifact. Never put this in the default build's dist or public directory.
export default defineConfig({
  root: resolve('src/train'),
  base,
  publicDir: false,
  build: { outDir: resolve('.cache/train-preview'), emptyOutDir: true },
  plugins: [
    react(),
    {
      name: 'train-assets',
      generateBundle() {
        for (const fileName of [...audioFiles, 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) {
          this.emitFile({ type: 'asset', fileName, source: readFileSync(resolve('public', fileName)) })
        }
      },
    },
    VitePWA({
      injectRegister: false,
      strategies: 'injectManifest',
      srcDir: '.',
      filename: 'sw.js',
      injectManifest: { globPatterns: ['**/*.{html,js,css,mp3,png}'] },
      manifest: {
        name: 'Lingo Lite · Train preview',
        short_name: 'Train preview',
        display: 'standalone',
        start_url: base + '#phrases',
        scope: base,
        background_color: '#f6f5ee',
        theme_color: '#122d32',
        icons: [192, 512].map((size) => ({ src: 'icon-' + size + '.png', sizes: size + 'x' + size, type: 'image/png' })),
      },
    }),
  ],
})
