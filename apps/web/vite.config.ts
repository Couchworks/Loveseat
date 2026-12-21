import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const manager = process.env.MANAGER_URL ?? 'http://localhost:3000'
const src = path.resolve(import.meta.dirname, './src')

// `--mode sample` builds the Preview: an in-browser sample backend answers every request, so it needs no manager.
export default defineConfig(({ mode }) => {
  const sample = mode === 'sample'
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        ...(sample ? [{ find: /^@\/lib\/transport$/, replacement: path.join(src, 'sample/transport.ts') }] : []),
        { find: '@', replacement: src },
      ],
    },
    // Sample images stay files: an attachment link to a `data:` URL can't be opened.
    build: sample ? { outDir: 'dist-sample', assetsInlineLimit: 0 } : {},
    server: {
      proxy: {
        '/api': manager,
        '/auth': manager,
      },
    },
  }
})
