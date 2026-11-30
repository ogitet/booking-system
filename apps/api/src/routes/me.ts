// ログインしているユーザー自身の情報を扱う API（/api/me/...）
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { validate } from '../lib/validator'
import { requireAuth, type AuthEnv } from '../middleware/auth'
import { customers } from '../schema'

const createCustomerSchema = z.object({
  tel: z
    .string({ error: '電話番号を入力してください' })
    // ハイフンや空白を取り除いてから、数字だけの形で保存する
    .transform((value) => value.replace(/[-\s]/g, ''))
    // 日本の電話番号：0 から始まる10桁か11桁
    .pipe(z.string().regex(/^0\d{9,10}$/, '電話番号の形式が正しくありません')),
})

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
