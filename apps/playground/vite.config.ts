import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite-plus'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('src', import.meta.url)),
      // `ws-cloud-api/webhooks` also verifies signatures, which the playground does not do.
      'node:crypto': fileURLToPath(new URL('src/lib/no-crypto.ts', import.meta.url))
    }
  },
  run: {
    tasks: {
      build: { command: 'vp build' },
      dev: { command: 'vp dev' },
      typecheck: { command: 'vue-tsc --noEmit' }
    }
  },
  test: { include: ['src/__tests__/**/*.test.ts'] }
})
