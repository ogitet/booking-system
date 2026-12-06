// 営業時間の入力ルール。API のバリデーションと、管理画面のフォームの両方で使う。
// 画面からも読み込まれるため、このファイルでは DB やサーバー専用のコードを import しないこと
import { z } from 'zod'

// 曜日の名前（0=日曜〜6=土曜。JavaScript の Date#getDay() と同じ並び）
export const DAY_OF_WEEK_LABELS = ['日', '月', '火', '水', '木', '金', '土'] as const

// 開店・閉店の時刻の選択肢（業務ルール：予約枠と同じ30分刻み）。08:00〜22:00
export const TIME_OPTIONS = Array.from({ length: (22 - 8) * 2 + 1 }, (_, i) => {
  const minutes = 8 * 60 + i * 30
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0')
  const mm = String(minutes % 60).padStart(2, '0')
  return `${hh}:${mm}`
})

const timeSchema = z
  .string({ error: '時刻を選んでください' })
  .refine((value) => TIME_OPTIONS.includes(value), '時刻は選択肢から選んでください')

// 1曜日分。定休日（isOpen: false）なら時刻は空にする
export const businessDaySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    isOpen: z.boolean(),
    startedAt: timeSchema.nullable(),
    endedAt: timeSchema.nullable(),
  })
  .superRefine((day, ctx) => {
    if (!day.isOpen) return
    if (day.startedAt === null) {
      ctx.addIssue({ code: 'custom', path: ['startedAt'], message: '開店時刻を選んでください' })
    }
    if (day.endedAt === null) {
      ctx.addIssue({ code: 'custom', path: ['endedAt'], message: '閉店時刻を選んでください' })
    }
    // "HH:MM" の形にそろえているので、文字列のまま比べても時刻の前後が分かる
    if (day.startedAt !== null && day.endedAt !== null && day.endedAt <= day.startedAt) {
      ctx.addIssue({ code: 'custom', path: ['endedAt'], message: '閉店時刻は開店時刻より後にしてください' })
    }
  })
  // 定休日の時刻は、送られてきても捨てる（DB に意味のない値を残さない）
  .transform((day) => (day.isOpen ? day : { ...day, startedAt: null, endedAt: null }))

// 1週間分（日曜〜土曜の7件がそろっていること）
export const businessHoursInputSchema = z.array(businessDaySchema).superRefine((days, ctx) => {
  const dayOfWeeks = new Set(days.map((day) => day.dayOfWeek))
  if (days.length !== 7 || dayOfWeeks.size !== 7) {
    ctx.addIssue({ code: 'custom', message: '日曜〜土曜の7日分を1件ずつ送ってください' })
  }
})
