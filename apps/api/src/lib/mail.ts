type Mail = {
  to: string
  subject: string
  text: string
}

// 開発中はローカルで確認し、本番では本文や再設定URLをログに残さない。
export async function sendMail({ to, subject, text }: Mail) {
  if (process.env.NODE_ENV === 'production') {
    const key = process.env.RESEND_API_KEY
    const from = process.env.MAIL_FROM
    if (!key || !from) throw new Error('メールの送信サービスが設定されていません')

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw new Error(`メールを送信できませんでした（${response.status}）`)
    return
  }
  console.log(['', '📧 ===== メール（開発用の表示） =====', `宛先: ${to}`, `件名: ${subject}`, '', text, '=================================', ''].join('\n'))
}
