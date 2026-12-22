import { and, eq, isNull } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { validate } from '../lib/validator'
import { requireAuth, type AuthEnv } from '../middleware/auth'
import { customers, reservations } from '../schema'
import { cancelReservation, customerHistory, reservationParam } from '../services/reservation-list'
import { bookingDates, getWebSchedule } from '../services/web-schedule'

const id = z.int().positive().max(2147483647)
const inputSchema = z.object({
  menuId: id,
  staffId: id.optional(),
  date: z.iso.date(),
  time: z.iso.time({ precision: -1 }),
})

export const reservationsRoute = new Hono<AuthEnv>()
  .get('/', requireAuth('customer'), async (c) => {
    return c.json(await customerHistory(c.var.user.id), 200)
  })
  .patch('/:id/cancel', requireAuth('customer'), validate('param', reservationParam), async (c) => {
    const row = await cancelReservation(c.req.valid('param').id, { userId: c.var.user.id })
    if (!row) return c.json({ message: 'キャンセルできません。当日は店舗にお電話ください' }, 409)
    return c.json(row, 200)
  })
  .post(
    '/',
    requireAuth('customer'),
    validate('json', inputSchema),
    async (c) => {
      const { menuId, staffId, date, time } = c.req.valid('json')
      if (!bookingDates(date).length) {
        return c.json({ message: '予約日は今日から30日先までで選んでください' }, 400)
      }
      const startedAt = new Date(`${date}T${time}:00+09:00`)

      return db.transaction(async (tx) => {
        // 同じお客様の二重送信で別のスタッフにも予約が入るのを防ぐ。
        const [customer] = await tx.select({ id: customers.id }).from(customers)
          .where(eq(customers.userId, c.var.user.id)).for('update')
        if (!customer) return c.json({ message: 'お客様の情報が登録されていません' }, 404)

        const [existing] = await tx.select({ id: reservations.id }).from(reservations)
          .where(and(
            eq(reservations.customerId, customer.id),
            eq(reservations.startedAt, startedAt),
            isNull(reservations.canceledAt),
          )).limit(1)
        if (existing) return c.json({ message: '同じ開始時刻に予約があります' }, 409)

        const result = await getWebSchedule(tx, [date], menuId, staffId)
        if (!result.days) return c.json({ message: result.error }, 404)

        // 取得範囲は予約日の1日分。キャンセル済みの予約は取得時に除外している。
        const candidates = result.days[0].candidates
          .filter(candidate => candidate.starts.some(start => start.getTime() === startedAt.getTime()))
          .map(candidate => ({
            staffId: candidate.staffId,
            workload: candidate.reservations.reduce(
              (total, row) => total + row.endedAt.getTime() - row.startedAt.getTime(), 0,
            ),
          }))
          .sort((a, b) => a.workload - b.workload || a.staffId - b.staffId)

        const endedAt = new Date(startedAt.getTime() + result.menu.durationMinutes * 60_000)
        for (const candidate of candidates) {
          const [created] = await tx.insert(reservations).values({
            customerId: customer.id,
            staffId: candidate.staffId,
            menuId,
            startedAt,
            endedAt,
            price: result.menu.price,
          })
            // 排他制約で競合したらこの INSERT だけを見送り、次の候補を試す。
            .onConflictDoNothing()
            .returning()
          if (created) return c.json(created, 201)
        }
        return c.json({ message: 'この時間は予約できません。別の時間を選んでください' }, 409)
      })
    },
  )
