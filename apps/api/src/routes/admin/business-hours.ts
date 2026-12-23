// 営業時間・定休日の管理（/api/admin/business-hours）。スタッフ専用（admin/index.ts で権限をチェックしている）
import { asc, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../../db.js'
import { validate } from '../../lib/validator.js'
import type { AuthEnv } from '../../middleware/auth.js'
import { businessHours } from '../../schema.js'
import { businessHoursInputSchema } from '../../schemas/business-hours.js'

// 1週間分（日曜〜土曜の7件）を返す。まだ行がない曜日は定休日として埋める（シードがなくても動くように。Q42）
async function getWeek() {
  const rows = await db.select().from(businessHours).orderBy(asc(businessHours.dayOfWeek))
  return Array.from({ length: 7 }, (_, dayOfWeek) => {
    const row = rows.find((r) => r.dayOfWeek === dayOfWeek)
    return {
      dayOfWeek,
      isOpen: row?.isOpen ?? false,
      // DB の time 型は "10:00:00" の形で返ってくるので、画面と同じ "10:00" にそろえる
      startedAt: row?.startedAt?.slice(0, 5) ?? null,
      endedAt: row?.endedAt?.slice(0, 5) ?? null,
    }
  })
}

// ON CONFLICT DO UPDATE の中で「追加しようとした値」を指す（PostgreSQL の excluded）
const excluded = (column: { name: string }) => sql.raw(`excluded.${column.name}`)

export const adminBusinessHoursRoute = new Hono<AuthEnv>()
  .get('/', async (c) => {
    return c.json(await getWeek(), 200)
  })

  // 1週間分をまとめて保存する。曜日の行があれば更新、なければ追加（upsert）。
  // 7件を1つの INSERT 文で送るので、途中で失敗しても半分だけ変わることはない（1つの SQL 文は全部成功か全部失敗のどちらか）
  .put('/', validate('json', businessHoursInputSchema), async (c) => {
    const days = c.req.valid('json')

    await db
      .insert(businessHours)
      .values(days)
      .onConflictDoUpdate({
        target: businessHours.dayOfWeek,
        set: {
          isOpen: excluded(businessHours.isOpen),
          startedAt: excluded(businessHours.startedAt),
          endedAt: excluded(businessHours.endedAt),
          // $onUpdate は ON CONFLICT DO UPDATE では働かないので、自分で入れる
          updatedAt: new Date(),
        },
      })

    return c.json(await getWeek(), 200)
  })
