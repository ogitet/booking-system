// メニューの入力ルール。API のバリデーションと、管理画面のフォームの両方で使う。
// 画面からも読み込まれるため、このファイルでは DB やサーバー専用のコードを import しないこと
import { z } from 'zod'

// 所要時間の選択肢（業務ルール：30分単位）。管理画面のセレクトボックスにも使う
export const DURATION_OPTIONS = [30, 60, 90, 120, 150, 180, 210, 240] as const

export const menuInputSchema = z.object({
  name: z.string().trim().min(1, 'メニュー名を入力してください').max(50, 'メニュー名は50文字以内にしてください'),
  durationMinutes: z
    .number({ error: '所要時間を選んでください' })
    .int()
    .refine((value) => (DURATION_OPTIONS as readonly number[]).includes(value), '所要時間は選択肢から選んでください'),
  price: z
    .number({ error: '料金を入力してください' })
    .int('料金は整数で入力してください')
    .min(0, '料金は0円以上にしてください')
    .max(1_000_000, '料金は100万円以下にしてください'),
})

// 編集では、変えたい項目だけを送れる。提供の停止・再開（isActive）もここで行う
export const menuUpdateSchema = menuInputSchema.partial().extend({
  isActive: z.boolean().optional(),
})
