// ローカル開発用のサーバーの起動。本番（Vercel）では、このファイルの代わりに Vercel が app を動かす
import { serve } from '@hono/node-server'
import { app } from './app.js'

const port = Number(process.env.PORT ?? 3000)

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API: http://localhost:${info.port}/api/health`)
})
