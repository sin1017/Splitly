import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, incoming) => {
            // Only rewrite a genuine same-origin development request, preserving CSRF checks.
            if (incoming.headers.origin === `http://${incoming.headers.host}`) {
              proxyRequest.setHeader('Origin', 'http://127.0.0.1:8787')
            }
          })
        },
      },
    },
  },
  plugins: [react(), tailwindcss()],
  worker: {
    format: 'es',
  },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
