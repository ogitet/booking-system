import { and, between, eq, inArray, isNull, sql } from 'drizzle-orm'
import { db } from '../db.js'
import { businessHours, closures, menus, reservations, staffHolidays, staffs } from '../schema.js'
import { todayInTokyo } from '../schemas/closure.js'
import { getAvailableWebStarts } from './availability.js'

// 日付だけの加算は UTC で行い、営業時間と組み合わせるときに日本時間を指定する。
function addDays(date: string, days: number) {
  const value = new Date(date)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export function bookingDates(startDate: string) {
  const today = todayInTokyo()
  const limit = addDays(today, 30)
  if (startDate < today || startDate > limit) return []
  return Array.from({ length: 7 }, (_, i) => addDays(startDate, i)).filter(date => date <= limit)
}

export async function getWebSchedule(
  connection: Pick<typeof db, 'select'>,
  dates: string[],
  menuId: number,
  staffId?: number,
  channel: 'web' | 'shop' = 'web',
) {
  const startDate = dates[0]
  const endDate = dates[dates.length - 1]
  const [menu] = await connection.select({ durationMinutes: menus.durationMinutes, price: menus.price }).from(menus)
    .where(and(eq(menus.id, menuId), eq(menus.isActive, true)))
  if (!menu) return { error: 'メニューが見つかりません' }

  const activeStaff = await connection.select({ id: staffs.id }).from(staffs)
    .where(and(eq(staffs.isActive, true), staffId ? eq(staffs.id, staffId) : undefined))
  if (staffId && !activeStaff.length) return { error: 'スタッフが見つかりません' }

  // 日ごと・スタッフごとに SQL を発行せず、対象期間をまとめて取得する。
  const ids = activeStaff.map(staff => staff.id)
  const hoursQuery = connection.select().from(businessHours)
  const closuresQuery = connection.select({ date: closures.date }).from(closures)
    .where(between(closures.date, startDate, endDate))
  const holidaysQuery = connection.select({ staffId: staffHolidays.staffId, date: staffHolidays.date }).from(staffHolidays)
    .where(and(inArray(staffHolidays.staffId, ids), between(staffHolidays.date, startDate, endDate)))
  const bookingsQuery = connection.select({
      staffId: reservations.staffId,
      startedAt: reservations.startedAt,
      endedAt: reservations.endedAt,
    }).from(reservations).where(and(
      inArray(reservations.staffId, ids),
      isNull(reservations.canceledAt),
      sql`tstzrange(${reservations.startedAt}, ${reservations.endedAt}, '[)') &&
          tstzrange(${startDate + 'T00:00:00+09:00'}, ${addDays(endDate, 1) + 'T00:00:00+09:00'}, '[)')`,
    ))
  // トランザクションでは1つの接続を共有するので、SQLを順に実行する。
  const [hours, closedDays, holidays, bookings] = connection === db
    ? await Promise.all([hoursQuery, closuresQuery, holidaysQuery, bookingsQuery])
    : [await hoursQuery, await closuresQuery, await holidaysQuery, await bookingsQuery] as const

  const now = new Date()
  const schedules = ids.map(id => ({
    staffId: id,
    holidays: new Set(holidays.filter(row => row.staffId === id).map(row => row.date)),
    reservations: bookings.filter(row => row.staffId === id),
  }))
  const days = dates.map(date => {
    const hoursToday = hours.find(row => row.dayOfWeek === new Date(date).getUTCDay())
    if (!hoursToday?.isOpen || !hoursToday.startedAt || !hoursToday.endedAt ||
        closedDays.some(row => row.date === date)) {
      return { date, candidates: [] }
    }

    const opensAt = new Date(`${date}T${hoursToday.startedAt}+09:00`)
    const closesAt = new Date(`${date}T${hoursToday.endedAt}+09:00`)
    const candidates = []
    for (const schedule of schedules) {
      if (schedule.holidays.has(date)) continue
      const starts = getAvailableWebStarts({
        opensAt, closesAt, now, channel, durationMinutes: menu.durationMinutes,
        reservations: schedule.reservations,
      })
      candidates.push({ ...schedule, starts })
    }
    return { date, candidates }
  })
  return { menu, days }
}
