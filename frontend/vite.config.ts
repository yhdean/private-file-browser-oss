import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backend = env.VITE_PROXY_TARGET || 'http://127.0.0.1:18081'
  return {
    // 生产构建由 Flask 在 /_ui/ 下提供
    base: mode === 'production' ? '/_ui/' : mode === 'mock' ? './' : '/',
    plugins: [vue()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      proxy: {
        // 联调真实后端：npm run dev:api
        '/_api': { target: backend, changeOrigin: false },
      },
    },
    build: { outDir: mode === 'production' ? '../web' : 'dist', emptyOutDir: true },
  }
})
