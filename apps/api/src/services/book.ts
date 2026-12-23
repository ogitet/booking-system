import { z } from 'zod'
import type { db } from '../db.js'
import { reservations } from '../schema.js'
import { getWebSchedule } from './web-schedule.js'

const id = z.int().positive().max(2147483647)
export const inputSchema = z.object({
  menuId: id,
  staffId: id.optional(),
  date: z.iso.date(),
  time: z.iso.time({ precision: -1 }),
})

export async function book(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  customerId: number,
  input: z.infer<typeof inputSchema>,
  channel: 'web' | 'shop',
) {
  const { date, time, menuId, staffId } = input
  const startedAt = new Date(`${date}T${time}:00+09:00`)
  const result = await getWebSchedule(tx, [date], menuId, staffId, channel)
  if (!result.days) return { error: result.error }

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
      customerId,
      staffId: candidate.staffId,
      menuId,
      startedAt,
      endedAt,
      price: result.menu.price,
    })
      // 排他制約で競合したらこの INSERT だけを見送り、次の候補を試す。
      .onConflictDoNothing()
      .returning()
    if (created) return { created }
  }
}
