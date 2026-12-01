import { inferAdditionalFields } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import type { auth } from '@booking/api/auth'

// Better Auth のクライアント。会員登録・ログイン・ログアウト・ログイン状態の取得（useSession）に使う。
// API の auth の型を読み込むことで、user.role にも型がつく（読み込むのは型だけで、API のコードは含まれない）
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
})
