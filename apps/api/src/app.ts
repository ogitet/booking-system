import { Hono } from 'hono'
import { sql } from 'drizzle-orm'
import { auth } from './auth'
import { db } from './db'
import { meRoute } from './routes/me'

// すべての API を /api の下に置く（本番ではフロントエンドと同じドメインで動かすため）
export const app = new Hono()
  .basePath('/api')
  // 会員登録・ログイン・ログアウトなどは Better Auth に任せる（/api/auth/sign-up/email など）
  .on(['GET', 'POST'], '/auth/*', (c) => auth.handler(c.req.raw))
  .get('/health', async (c) => {
    try {
      await db.execute(sql`SELECT 1`)
      return c.json({ status: 'ok', db: 'ok' })
    } catch (error) {
      console.error(error)
      return c.json({ status: 'error', db: 'unreachable' }, 503)
    }
  })
  .route('/me', meRoute)

// フロントエンドが API の型を使うための型（Hono の RPC）
export type AppType = typeof app
