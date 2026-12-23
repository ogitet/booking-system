// スタッフの休みの管理（/api/admin/staffs/:id/holidays）。スタッフ専用
import { and, asc, eq, gte } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../../db.js'
import { getPgErrorCode, PG_ERROR } from '../../lib/db-error.js'
import { validate } from '../../lib/validator.js'
import type { AuthEnv } from '../../middleware/auth.js'
import { staffHolidays, staffs } from '../../schema.js'
import { closureInputSchema, todayInTokyo } from '../../schemas/closure.js'

const positiveId = z.coerce.number({ error: 'ID が正しくありません' }).int().min(1).max(2_147_483_647)
const idParamSchema = z.object({
  id: positiveId,
})
const deleteParamSchema = idParamSchema.extend({ holidayId: positiveId })

const holidayColumns = { id: staffHolidays.id, date: staffHolidays.date }

async function staffExists(id: number) {
  const [staff] = await db.select({ id: staffs.id }).from(staffs).where(eq(staffs.id, id))
  return staff !== undefined
}

export const adminStaffHolidaysRoute = new Hono<AuthEnv>()
  // 一覧：日本時間の今日以降だけを、日付の早い順に（過去の行は DB に残すが、返さない。Q44）
  // 存在しないスタッフなら404を返す
  .get('/:id/holidays', validate('param', idParamSchema), async (c) => {
    const { id } = c.req.valid('param')
    if (!(await staffExists(id))) {
      return c.json({ message: 'スタッフが見つかりません' }, 404)
    }

    const rows = await db
      .select(holidayColumns)
      .from(staffHolidays)
      .where(and(eq(staffHolidays.staffId, id), gte(staffHolidays.date, todayInTokyo())))
      .orderBy(asc(staffHolidays.date))
    return c.json(rows, 200)
  })

  // 追加。同じ日付が2回登録されるのは、DB のユニーク制約で防ぐ（Q45）。
  // 先に SELECT で確かめる方法だと、2人が同時に登録したときにすり抜けるため
  .post('/:id/holidays', validate('param', idParamSchema), validate('json', closureInputSchema), async (c) => {
    const { id } = c.req.valid('param')
    const { date } = c.req.valid('json')
    if (!(await staffExists(id))) {
      return c.json({ message: 'スタッフが見つかりません' }, 404)
    }

    try {
      const [created] = await db.insert(staffHolidays).values({ staffId: id, date }).returning(holidayColumns)
      return c.json(created!, 201)
    } catch (error) {
      if (getPgErrorCode(error) === PG_ERROR.uniqueViolation) {
        return c.json({ message: `${date} はすでにスタッフの休み日に登録されています` }, 409)
      }
      throw error
    }
  })

  // 削除。どのテーブルからも参照されていないので、行を本当に消す（物理削除）
  .delete('/:id/holidays/:holidayId', validate('param', deleteParamSchema), async (c) => {
    const { id, holidayId } = c.req.valid('param')
    const [deleted] = await db
      .delete(staffHolidays)
      .where(and(eq(staffHolidays.staffId, id), eq(staffHolidays.id, holidayId)))
      .returning({ id: staffHolidays.id })
    if (!deleted) {
      return c.json({ message: 'スタッフの休みが見つかりません' }, 404)
    }
    return c.body(null, 204)
  })
