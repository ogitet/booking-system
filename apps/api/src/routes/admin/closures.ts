// 臨時休業の管理（/api/admin/closures）。スタッフ専用（admin/index.ts で権限をチェックしている）
import { asc, eq, gte } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../../db.js'
import { getPgErrorCode, PG_ERROR } from '../../lib/db-error.js'
import { validate } from '../../lib/validator.js'
import type { AuthEnv } from '../../middleware/auth.js'
import { closures } from '../../schema.js'
import { closureInputSchema, todayInTokyo } from '../../schemas/closure.js'

const idParamSchema = z.object({
  id: z.coerce.number({ error: 'ID が正しくありません' }).int().positive(),
})

export const adminClosuresRoute = new Hono<AuthEnv>()
  // 一覧：日本時間の今日以降だけを、日付の早い順に（過去の行は DB に残すが、返さない。Q44）
  .get('/', async (c) => {
    const rows = await db
      .select({ id: closures.id, date: closures.date })
      .from(closures)
      .where(gte(closures.date, todayInTokyo()))
      .orderBy(asc(closures.date))
    return c.json(rows, 200)
  })

  // 追加。同じ日付が2回登録されるのは、DB のユニーク制約で防ぐ（Q45）。
  // 先に SELECT で確かめる方法だと、2人が同時に登録したときにすり抜けるため
  .post('/', validate('json', closureInputSchema), async (c) => {
    const { date } = c.req.valid('json')
    try {
      const [created] = await db.insert(closures).values({ date }).returning({ id: closures.id, date: closures.date })
      return c.json(created!, 201)
    } catch (error) {
      if (getPgErrorCode(error) === PG_ERROR.uniqueViolation) {
        return c.json({ message: `${date} はすでに臨時休業日に登録されています` }, 409)
      }
      throw error
    }
  })

  // 削除。どのテーブルからも参照されていないので、行を本当に消す（物理削除）
  .delete('/:id', validate('param', idParamSchema), async (c) => {
    const { id } = c.req.valid('param')
    const [deleted] = await db.delete(closures).where(eq(closures.id, id)).returning({ id: closures.id })
    if (!deleted) {
      return c.json({ message: '臨時休業日が見つかりません' }, 404)
    }
    return c.body(null, 204)
  })
