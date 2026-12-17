const MINUTE_MS = 60_000
const SLOT_MINUTES = 30
const WEB_BOOKING_LEAD_MINUTES = 30

// 営業日に出勤するスタッフ1人分。reservations にはキャンセルされていない予約を渡す。
export function getAvailableWebStarts(input: {
  opensAt: Date
  closesAt: Date
  now: Date
  durationMinutes: number
  reservations: { startedAt: Date; endedAt: Date }[]
}): Date[] {
  const earliestStart = input.now.getTime() + WEB_BOOKING_LEAD_MINUTES * MINUTE_MS
  const duration = input.durationMinutes * MINUTE_MS
  const starts: Date[] = []

  for (
    let start = input.opensAt.getTime();
    start + duration <= input.closesAt.getTime();
    start += SLOT_MINUTES * MINUTE_MS
  ) {
    if (start < earliestStart) continue
    const end = start + duration
    const overlaps = input.reservations.some(
      (reservation) => start < reservation.endedAt.getTime() && reservation.startedAt.getTime() < end,
    )
    if (!overlaps) starts.push(new Date(start))
  }
  return starts
}
