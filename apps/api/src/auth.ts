import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { db } from './db'
import { sendMail } from './lib/mail'
import * as schema from './schema'

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    // パスワードの再設定のメール。url を開くと、トークンを確認してから画面の /reset-password に移る
    sendResetPassword: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: '【Salon Booking】パスワードの再設定',
        text: [
          `${user.name} 様`,
          '',
          '下記の URL から、パスワードを再設定してください。',
          url,
          '',
          'この URL の有効期限は1時間です。',
          'お心当たりがない場合は、このメールを破棄してください。',
        ].join('\n'),
      })
    },
    // パスワードを再設定したら、ほかの端末のログインをすべて終了させる（盗まれたセッションを使えなくする）
    revokeSessionsOnPasswordReset: true,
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
