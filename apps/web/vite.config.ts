import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
  resolve: {
    // @/ で src/ を参照する（shadcn/ui の部品はこの書き方を前提にしている）
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // /api へのリクエストを API サーバーに転送する。
    // ブラウザから見て画面と API が同じオリジンになり、本番（Vercel）と同じ条件で動く
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
