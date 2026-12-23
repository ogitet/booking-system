import { Hono } from 'hono'
import { z } from 'zod'
import { customers } from '../../schema.js'
import { db } from '../../db.js'
import { telSchema } from '../../schemas/customer.js'
import { book, inputSchema } from '../../services/book.js'
import { bookingDates } from '../../services/web-schedule.js'
import { validate } from '../../lib/validator.js'
import type { AuthEnv } from '../../middleware/auth.js'
import { cancelReservation, reservationParam, shopReservations } from '../../services/reservation-list.js'

const guestInput = inputSchema.extend({
  name: z.string().trim().min(1).max(100),
  tel: telSchema,
})

class SlotTaken extends Error {}

export const adminReservationsRoute = new Hono<AuthEnv>()
  .get('/', validate('query', z.object({ date: z.iso.date() })), async (c) => {
    return c.json(await shopReservations(c.req.valid('query').date), 200)
  })
  .patch('/:id/cancel', validate('param', reservationParam), async (c) => {
    const row = await cancelReservation(c.req.valid('param').id, 'staff')
    if (!row) return c.json({ message: 'この予約はキャンセルできません' }, 409)
    return c.json(row, 200)
  })
  .post('/', validate('json', guestInput), async (c) => {
    const input = c.req.valid('json')
    if (!bookingDates(input.date).length) return c.json({ message: '予約期間外です' }, 400)
    try {
      const reservation = await db.transaction(async (tx) => {
        const [guest] = await tx.insert(customers)
          .values({ name: input.name, tel: input.tel }).returning({ id: customers.id })
        const result = await book(tx, guest.id, input, 'shop')
        // 競合したらお客様の登録も取り消す。
        if (!result?.created) throw new SlotTaken()
        return result.created
      })
      return c.json(reservation, 201)
    } catch (error) {
      if (error instanceof SlotTaken) return c.json({ message: '別の時間を選んでください' }, 409)
      throw error
    }
  })
