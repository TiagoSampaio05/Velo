import { defineConfig } from '@playwright/test'

const PORT = Number(process.env.VELO_E2E_PORT ?? 4173) // outra porta se a 4173 estiver ocupada (um preview aberto)

/**
 * Testes ponta a ponta (Chromium headless) contra o build servido por `vite preview` em todas as interfaces:
 * o mesmo servidor é aberto por localhost (contexto seguro) e pelo IP da rede (http, contexto NÃO seguro, como o iPhone
 * a abrir http://192.168.x.x), para apanhar erros como crypto.randomUUID inexistente.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './tests/e2e/globalSetup.ts',
  timeout: 240_000,
  expect: { timeout: 30_000 },
  retries: 0,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, headless: true, trace: 'retain-on-failure' },
  webServer: {
    command: `npm run build && npx vite preview --host 0.0.0.0 --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    timeout: 180_000,
    reuseExistingServer: false,
  },
})
