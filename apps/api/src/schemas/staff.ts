// スタッフの入力ルール。API のバリデーションと、管理画面のフォームの両方で使う。
// 画面からも読み込まれるため、このファイルでは DB やサーバー専用のコードを import しないこと
import { z } from 'zod'

const nameSchema = z.string().trim().min(1, '名前を入力してください').max(50, '名前は50文字以内にしてください')

// 追加：名前とメールアドレスだけ。パスワードは本人が招待メールから決める（Q47）
export const staffInputSchema = z.object({
  name: nameSchema,
  email: z.email('メールアドレスの形式が正しくありません'),
})

// 編集：名前の変更と、退職・復帰（isActive）。メールアドレスはログインに使うので、ここでは変えない
export const staffUpdateSchema = z.object({
  name: nameSchema.optional(),
  isActive: z.boolean().optional(),
})
