import { eq } from 'drizzle-orm'
import { auth } from '../auth.js'
import { db } from '../db.js'
import { staffs, user } from '../schema.js'

type CreateStaffInput = {
  name: string
  email: string
  password: string
}

// スタッフのアカウントを作る。シードのスクリプトと、⑥ 管理画面の「スタッフの追加」で使う
export async function createStaff({ name, email, password }: CreateStaffInput) {
  // 1. Better Auth でアカウントを作る（この時点では role は customer）
  const { user: created } = await auth.api.signUpEmail({
    body: { name, email, password },
  })

  try {
    // 2. role を staff にして、staffs を作る（この2つは1つのトランザクションにまとめる）
    return await db.transaction(async (tx) => {
      await tx.update(user).set({ role: 'staff' }).where(eq(user.id, created.id))
      const [staff] = await tx.insert(staffs).values({ name, userId: created.id }).returning()
      return staff!
    })
  } catch (error) {
    // 補償処理：2 が失敗したら、1 で作ったアカウントを削除して元に戻す。
    // 1 と 2 は別々に DB に書き込むため、1つのトランザクションにできない
    await db.delete(user).where(eq(user.id, created.id))
    throw error
  }
}
