import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError } from 'better-auth/api'
import { eq } from 'drizzle-orm'
import { db } from './db.js'
import { sendMail } from './lib/mail.js'
import * as schema from './schema.js'

// スタッフの招待メールの URL を開いたあとに移る画面。
// パスワード再設定と同じ仕組みを使い、?invited=1 で「招待」だと見分ける（Q47）
export const STAFF_INVITATION_REDIRECT = '/reset-password?invited=1'

function resetPasswordMail(name: string, url: string) {
  return {
    subject: '【Salon Booking】パスワードの再設定',
    text: [
      `${name} 様`,
      '',
      '下記の URL から、パスワードを再設定してください。',
      url,
      '',
      'この URL の有効期限は1時間です。',
      'お心当たりがない場合は、このメールを破棄してください。',
    ].join('\n'),
  }
}

function staffInvitationMail(name: string, url: string) {
  return {
    subject: '【Salon Booking】スタッフ用アカウントのご案内',
    text: [
      `${name} 様`,
      '',
      '管理画面のスタッフ用アカウントが作成されました。',
      '下記の URL から、パスワードを設定してください。',
      url,
      '',
      'この URL の有効期限は1時間です。期限が切れた場合は、ログイン画面の「パスワードを忘れた方」から設定してください。',
    ].join('\n'),
  }
}

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    // パスワードの再設定のメール。url を開くと、トークンを確認してから画面の /reset-password に移る
    sendResetPassword: async ({ user, url }) => {
      // url の callbackURL が招待用の画面なら、招待の文面にする
      const invited = new URL(url).searchParams.get('callbackURL') === STAFF_INVITATION_REDIRECT
      const mail = invited ? staffInvitationMail(user.name, url) : resetPasswordMail(user.name, url)
      await sendMail({ to: user.email, ...mail })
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
  databaseHooks: {
    session: {
      create: {
        // ログインする（セッションを作る）直前に呼ばれる。退職したスタッフはログインさせない（Q48）
        before: async (newSession) => {
          const [staff] = await db
            .select({ isActive: schema.staffs.isActive })
            .from(schema.staffs)
            .where(eq(schema.staffs.userId, newSession.userId))
          if (staff && !staff.isActive) {
            throw new APIError('FORBIDDEN', { code: 'STAFF_INACTIVE', message: 'このアカウントは利用できません' })
          }
        },
      },
    },
  },
})
