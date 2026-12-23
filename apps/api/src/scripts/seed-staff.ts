// スタッフのアカウントを作るスクリプト。会員登録の画面からはスタッフを作れないため、最初の1人はこれで作る。
// 使い方：pnpm --filter @booking/api db:seed-staff
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { z } from 'zod'
import { createStaff } from '../services/staff.js'

const inputSchema = z.object({
  name: z.string().trim().min(1, '名前を入力してください'),
  email: z.email('メールアドレスの形式が正しくありません'),
  password: z.string().min(8, 'パスワードは8文字以上にしてください'),
})

// パスワードの入力中だけ、画面への表示を止める（ターミナルの履歴にも残らない）
let muted = false
const output = new Writable({
  write(chunk, encoding, callback) {
    if (!muted) process.stdout.write(chunk, encoding)
    callback()
  },
})
const rl = createInterface({ input: process.stdin, output, terminal: true })

async function askHidden(question: string) {
  process.stdout.write(question)
  muted = true
  const answer = await rl.question('')
  muted = false
  process.stdout.write('\n')
  return answer
}

async function main() {
  const name = await rl.question('名前: ')
  const email = await rl.question('メールアドレス: ')
  const password = await askHidden('パスワード（8文字以上）: ')
  const confirmation = await askHidden('パスワード（確認）: ')
  rl.close()

  if (password !== confirmation) {
    throw new Error('パスワードが一致しません')
  }
  const result = inputSchema.safeParse({ name, email, password })
  if (!result.success) {
    throw new Error(result.error.issues.map((issue) => issue.message).join('\n'))
  }

  const staff = await createStaff(result.data)
  console.log(`スタッフを作成しました（staffs.id: ${staff.id}、名前: ${staff.name}）`)
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(`エラー: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  })
