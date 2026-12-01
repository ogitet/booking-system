type Mail = {
  to: string
  subject: string
  text: string
}

// メールを送る。メールの送信サービス（Resend など）は ⑨ デプロイでつなぐ。
// それまでは、開発中に限ってメールの代わりにターミナルに表示する
export async function sendMail({ to, subject, text }: Mail) {
  if (process.env.NODE_ENV === 'production') {
    // 本番でターミナル（ログ）に表示すると、再設定の URL などがログに残ってしまうため、送らずにエラーにする
    throw new Error('メールの送信サービスが設定されていません')
  }
  console.log(['', '📧 ===== メール（開発用の表示） =====', `宛先: ${to}`, `件名: ${subject}`, '', text, '=================================', ''].join('\n'))
}
