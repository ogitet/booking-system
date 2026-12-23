// 予約のスタッフ選択で使う公開一覧
import { asc, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../db.js'
import { staffs } from '../schema.js'

export const staffsRoute = new Hono().get('/', async (c) => {
  const rows = await db
    .select({ id: staffs.id, name: staffs.name })
    .from(staffs)
    .where(eq(staffs.isActive, true))
    .orderBy(asc(staffs.id))
  return c.json(rows, 200)
})
