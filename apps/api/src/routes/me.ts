// ログインしているユーザー自身の情報を扱う API（/api/me/...）
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../db.js'
import { validate } from '../lib/validator.js'
import { requireAuth, type AuthEnv } from '../middleware/auth.js'
import { customers } from '../schema.js'
import { createCustomerSchema } from '../schemas/customer.js'

export const meRoute = new Hono<AuthEnv>()
  // 会員登録の2段階目：自分の customers（お客様の情報）を作る
  .post('/customer', requireAuth('customer'), validate('json', createCustomerSchema), async (c) => {
    const user = c.var.user
    const { tel } = c.req.valid('json')

    const [created] = await db
      .insert(customers)
      .values({ name: user.name, tel, userId: user.id })
      // すでに作られていたら何もしない（user_id のユニーク制約で判定する）
      .onConflictDoNothing({ target: customers.userId })
      .returning()

    if (!created) {
      // 409：すでに作られている（通信が切れて再送した場合など）
      return c.json({ message: 'お客様の情報はすでに登録されています' }, 409)
    }
    // 201：新しく作った
    return c.json(created, 201)
  })

  // GET /api/me/customer：自分の customers（お客様の情報）を取得する
  .get('/customer', requireAuth('customer'), async (c) => {
    const user = c.var.user

    const [customer] = await db.select().from(customers).where(eq(customers.userId, user.id))

    if (!customer) {
      // 404：まだ作られていない
      return c.json({ message: 'お客様の情報が登録されていません' }, 404)
    }
    // 200：取得できた
    return c.json(customer, 200)
  })
