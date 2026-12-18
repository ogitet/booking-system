import { and, between, eq, inArray, isNull, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { validate } from '../lib/validator'
import { businessHours, closures, menus, reservations, staffHolidays, staffs } from '../schema'
import { todayInTokyo } from '../schemas/closure'
import { getAvailableWebStarts } from '../services/availability'

const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().max(2147483647))
const querySchema = z.object({
  startDate: z.iso.date(),
  menuId: id,
  staffId: id.optional(),
})

// 日付だけの加算は UTC で行い、営業時間と組み合わせるときに日本時間を指定する。
function addDays(date: string, days: number) {
  const value = new Date(date)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

const timeInTokyo = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  hour: '2-digit',
  minute: '2-digit',
})

export const availabilityRoute = new Hono().get('/', validate('query', querySchema), async (c) => {
  const { startDate, menuId, staffId } = c.req.valid('query')
  const today = todayInTokyo()
  const limit = addDays(today, 30)
  if (startDate < today || startDate > limit) {
    return c.json({ message: '開始日は今日から30日先までで選んでください' }, 400)
  }
  const dates = Array.from({ length: 7 }, (_, i) => addDays(startDate, i)).filter(date => date <= limit)
  const endDate = dates[dates.length - 1]

  const [menu] = await db.select({ durationMinutes: menus.durationMinutes }).from(menus)
    .where(and(eq(menus.id, menuId), eq(menus.isActive, true)))
  if (!menu) return c.json({ message: 'メニューが見つかりません' }, 404)

  const activeStaff = await db.select({ id: staffs.id }).from(staffs)
    .where(and(eq(staffs.isActive, true), staffId ? eq(staffs.id, staffId) : undefined))
  if (!activeStaff.length) {
    if (staffId) return c.json({ message: 'スタッフが見つかりません' }, 404)
    return c.json(dates.map(date => ({ date, slots: [] as string[] })), 200)
  }

  // 日ごと・スタッフごとに SQL を発行せず、対象期間をまとめて取得する。
  const ids = activeStaff.map(staff => staff.id)
  const [hours, closedDays, holidays, bookings] = await Promise.all([
    db.select().from(businessHours),
    db.select({ date: closures.date }).from(closures).where(between(closures.date, startDate, endDate)),
    db.select({ staffId: staffHolidays.staffId, date: staffHolidays.date }).from(staffHolidays)
      .where(and(inArray(staffHolidays.staffId, ids), between(staffHolidays.date, startDate, endDate))),
    db.select({
      staffId: reservations.staffId,
      startedAt: reservations.startedAt,
      endedAt: reservations.endedAt,
    }).from(reservations).where(and(
      inArray(reservations.staffId, ids),
      isNull(reservations.canceledAt),
      sql`tstzrange(${reservations.startedAt}, ${reservations.endedAt}, '[)') &&
          tstzrange(${startDate + 'T00:00:00+09:00'}, ${addDays(endDate, 1) + 'T00:00:00+09:00'}, '[)')`,
    )),
  ])

  const now = new Date()
  const schedules = ids.map(id => ({
    holidays: new Set(holidays.filter(row => row.staffId === id).map(row => row.date)),
    reservations: bookings.filter(row => row.staffId === id),
  }))
  const days = dates.map(date => {
    const hoursToday = hours.find(row => row.dayOfWeek === new Date(date).getUTCDay())
    if (!hoursToday?.isOpen || !hoursToday.startedAt || !hoursToday.endedAt ||
        closedDays.some(row => row.date === date)) {
      return { date, slots: [] }
    }

    const opensAt = new Date(`${date}T${hoursToday.startedAt}+09:00`)
    const closesAt = new Date(`${date}T${hoursToday.endedAt}+09:00`)
    const slots = new Set<string>()
    for (const schedule of schedules) {
      if (schedule.holidays.has(date)) continue
      const starts = getAvailableWebStarts({
        opensAt, closesAt, now, durationMinutes: menu.durationMinutes,
        reservations: schedule.reservations,
      })
      for (const start of starts) slots.add(timeInTokyo.format(start))
    }
    return { date, slots: [...slots].sort() }
  })
  return c.json(days, 200)
})
