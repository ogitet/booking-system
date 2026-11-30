import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { db } from './db'
import * as schema from './schema'

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      role: {
        type: ['customer', 'staff'],
        required: false,
        defaultValue: 'customer',
        // 会員登録のリクエストで role を指定できないようにする。
        // これがないと、role: "staff" を送るだけで誰でもスタッフになれてしまう
        input: false,
      },
    },
  },
})
