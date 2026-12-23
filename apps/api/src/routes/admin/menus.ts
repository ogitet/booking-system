// メニューの管理（/api/admin/menus）。スタッフ専用（admin/index.ts で権限をチェックしている）
import { asc, desc, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../../db.js'
import { validate } from '../../lib/validator.js'
import type { AuthEnv } from '../../middleware/auth.js'
import { menus } from '../../schema.js'
import { menuInputSchema, menuUpdateSchema } from '../../schemas/menu.js'

const idParamSchema = z.object({
  id: z.coerce.number({ error: 'ID が正しくありません' }).int().positive(),
})

export const adminMenusRoute = new Hono<AuthEnv>()
  // 一覧：提供中を先に、その中では追加した順
  .get('/', async (c) => {
    const rows = await db.select().from(menus).orderBy(desc(menus.isActive), asc(menus.id))
    return c.json(rows, 200)
  })

  // 追加
  .post('/', validate('json', menuInputSchema), async (c) => {
    const input = c.req.valid('json')
    const [created] = await db.insert(menus).values(input).returning()
    return c.json(created!, 201)
  })

  // 編集（送られてきた項目だけを変える）。isActive で提供の停止・再開もする
  .patch('/:id', validate('param', idParamSchema), validate('json', menuUpdateSchema), async (c) => {
    const { id } = c.req.valid('param')
    const input = c.req.valid('json')

    if (Object.keys(input).length === 0) {
      return c.json({ message: '変更する項目がありません' }, 400)
    }

    const [updated] = await db.update(menus).set(input).where(eq(menus.id, id)).returning()
    if (!updated) {
      return c.json({ message: 'メニューが見つかりません' }, 404)
    }
    return c.json(updated, 200)
  })
