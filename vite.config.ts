import { readFileSync } from 'node:fs'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  // GitHub Pages serve em /<repo>/; definir BASE=/<repo>/ no build de deploy.
  base: process.env.BASE ?? '/',
  plugins: [
    // só com HTTPS=1 (scripts dev:https / preview:https): certificado autoassinado para testar no iPhone em contexto seguro
    ...(process.env.HTTPS ? [basicSsl()] : []),
    VitePWA({
      registerType: 'prompt', // a versão nova espera pelo toque em "Atualizar" (src/ui/update.ts); com autoUpdate apagava os ficheiros da versão aberta
      // por defeito o Workbox não guarda fontes: sem isto a app ficaria sem letra offline
      // clientsClaim: a primeira visita fica logo com service worker; sem ele, a versão seguinte ativava-se sem esperar por essa página
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'], clientsClaim: true },
      includeAssets: ['favicon.svg', 'icon-192.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Velo',
        short_name: 'Velo',
        lang: 'pt-PT',
        description: 'Velocidade, força e potência da barra a partir de vídeo.',
        // o manifest só tem uma cor: a do tema claro; o escuro vem das <meta theme-color> com media e do tema escolhido na app
        theme_color: '#f4f5f1',
        background_color: '#f4f5f1',
        display: 'standalone',
        orientation: 'any',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  // os testes sintéticos desenham centenas de frames: o limite por defeito (5 s) falha em máquinas lentas como o CI
  test: { include: ['tests/**/*.test.ts'], testTimeout: 120_000 },
})
