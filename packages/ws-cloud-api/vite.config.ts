import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite-plus'

export default defineConfig({
  pack: {
    attw: { level: 'error', profile: 'node16' },
    dts: true,
    entry: {
      arktype: 'src/schemas/arktype/index.ts',
      'flows-endpoint': 'src/flows-endpoint/index.ts',
      index: 'src/index.ts',
      webhooks: 'src/webhooks/index.ts'
    },
    exports: true,
    format: ['cjs', 'esm'],
    publint: { strict: true }
  },
  resolve: { alias: { '@': fileURLToPath(new URL('src', import.meta.url)) } },
  test: { include: ['src/__tests__/**/*.test.ts'] }
})
