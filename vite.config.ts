import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  // GitHub Pages serve em /<repo>/; definir BASE=/<repo>/ no build de deploy.
  base: process.env.BASE ?? '/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // por defeito o Workbox não guarda fontes: sem isto a app ficaria sem letra offline
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'] },
      includeAssets: ['favicon.svg', 'icon-192.png'],
      manifest: {
        name: 'Velo',
        short_name: 'Velo',
        lang: 'pt-PT',
        description: 'Velocidade, força e potência da barra a partir de vídeo.',
        theme_color: '#0b0f14',
        background_color: '#0b0f14',
        display: 'standalone',
        orientation: 'any',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
})
