import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db.js'
import { validate } from '../lib/validator.js'
import { bookingDates, getWebSchedule } from '../services/web-schedule.js'

const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().max(2147483647))
const querySchema = z.object({
  startDate: z.iso.date(),
  menuId: id,
  staffId: id.optional(),
})

const timeInTokyo = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  hour: '2-digit',
  minute: '2-digit',
})

export function availabilityFor(channel: 'web' | 'shop') {
  return new Hono().get('/', validate('query', querySchema), async (c) => {
    const { startDate, menuId, staffId } = c.req.valid('query')
    const dates = bookingDates(startDate)
    if (!dates.length) return c.json({ message: '開始日は今日から30日先までで選んでください' }, 400)

    const result = await getWebSchedule(db, dates, menuId, staffId, channel)
    if (!result.days) return c.json({ message: result.error }, 404)

    const days = result.days.map(({ date, candidates }) => {
      const slots = new Set<string>()
      for (const candidate of candidates) {
        for (const start of candidate.starts) slots.add(timeInTokyo.format(start))
      }
      return { date, slots: [...slots].sort() }
    })
    return c.json(days, 200)
  })
}

export const availabilityRoute = availabilityFor('web')
