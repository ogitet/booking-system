import { Hono } from 'hono'
import { z } from 'zod'
import { validate } from '../../lib/validator'
import type { AuthEnv } from '../../middleware/auth'
import { cancelReservation, reservationParam, shopReservations } from '../../services/reservation-list'

export const adminReservationsRoute = new Hono<AuthEnv>()
  .get('/', validate('query', z.object({ date: z.iso.date() })), async (c) => {
    return c.json(await shopReservations(c.req.valid('query').date), 200)
  })
  .patch('/:id/cancel', validate('param', reservationParam), async (c) => {
    const row = await cancelReservation(c.req.valid('param').id, 'staff')
    if (!row) return c.json({ message: 'この予約はキャンセルできません' }, 409)
    return c.json(row, 200)
  })
