import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // /api へのリクエストを API サーバーに転送する。
    // ブラウザから見て画面と API が同じオリジンになり、本番（Vercel）と同じ条件で動く
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
