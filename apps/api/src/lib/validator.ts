import { zValidator } from '@hono/zod-validator'
import type { ValidationTargets } from 'hono'
import { z, type ZodType } from 'zod'

// Zod のエラーメッセージを日本語にする（自分でメッセージを書いていないエラー用）
z.config(z.locales.ja())

// zValidator を包んで、バリデーションのエラーをこのアプリ共通の形で返す。
// 例：{ "message": "入力内容に誤りがあります", "errors": [{ "path": "tel", "message": "電話番号の形式が正しくありません" }] }
export const validate = <T extends ZodType, Target extends keyof ValidationTargets>(
  target: Target,
  schema: T,
) =>
  zValidator(target, schema, (result, c) => {
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }))
      return c.json({ message: '入力内容に誤りがあります', errors }, 400)
    }
  })
