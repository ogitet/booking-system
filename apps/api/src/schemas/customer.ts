// お客様の情報の入力ルール。API のバリデーションと、画面のフォームの両方で使う。
// 画面からも読み込まれるため、このファイルでは DB やサーバー専用のコードを import しないこと
import { z } from 'zod'

export const telSchema = z
  .string({ error: '電話番号を入力してください' })
  // ハイフンや空白を取り除いてから、数字だけの形で保存する
  .transform((value) => value.replace(/[-\s]/g, ''))
  // 日本の電話番号：0 から始まる10桁か11桁
  .pipe(z.string().regex(/^0\d{9,10}$/, '電話番号の形式が正しくありません'))

export const createCustomerSchema = z.object({
  tel: telSchema,
})
