import { and, eq, isNull } from 'drizzle-orm'
import { Hono } from 'hono'
import { book, inputSchema } from '../services/book.js'
import { db } from '../db.js'
import { validate } from '../lib/validator.js'
import { requireAuth, type AuthEnv } from '../middleware/auth.js'
import { customers, reservations } from '../schema.js'
import { cancelReservation, customerHistory, reservationParam } from '../services/reservation-list.js'
import { bookingDates } from '../services/web-schedule.js'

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
      const { date, time } = c.req.valid('json')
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

        const result = await book(tx, customer.id, c.req.valid('json'), 'web')
        if (result?.error) return c.json({ message: result.error }, 404)
        if (result?.created) return c.json(result.created, 201)
        return c.json({ message: 'この時間は予約できません。別の時間を選んでください' }, 409)
      })
    },
  )
