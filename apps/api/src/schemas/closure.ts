// 臨時休業の入力ルール。API のバリデーションと、管理画面のフォームの両方で使う。
// 画面からも読み込まれるため、このファイルでは DB やサーバー専用のコードを import しないこと
import { z } from 'zod'

// 日本時間の今日の日付（"YYYY-MM-DD"）。サーバー（本番は UTC）でもブラウザでも同じ結果になるように、タイムゾーンを指定する。
// sv-SE（スウェーデン）の形式は "2026-12-07" のように ISO と同じ並びになるので、これを使う
export function todayInTokyo() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date())
}

export const closureInputSchema = z.object({
  date: z
    .iso.date({ error: '日付を選んでください', abort: true }) // 日付の形が正しくなければ、ここで止める（後ろのチェックをしない）
    // "YYYY-MM-DD" の形にそろっているので、文字列のまま比べても日付の前後が分かる
    .refine((value) => value >= todayInTokyo(), '今日以降の日付を選んでください'),
})
