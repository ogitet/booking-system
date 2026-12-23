// スタッフの管理（/api/admin/staffs）。スタッフ専用（admin/index.ts で権限をチェックしている）
import { randomBytes } from 'node:crypto'
import { APIError } from 'better-auth/api'
import { asc, desc, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { auth, STAFF_INVITATION_REDIRECT } from '../../auth.js'
import { db } from '../../db.js'
import { validate } from '../../lib/validator.js'
import type { AuthEnv } from '../../middleware/auth.js'
import { session, staffs, user } from '../../schema.js'
import { staffInputSchema, staffUpdateSchema } from '../../schemas/staff.js'
import { createStaff } from '../../services/staff.js'

const idParamSchema = z.object({
  id: z.coerce.number({ error: 'ID が正しくありません' }).int().positive(),
})

// 画面に返す項目（メールアドレスは user にあるので、つないで取る）
const staffColumns = { id: staffs.id, name: staffs.name, email: user.email, isActive: staffs.isActive }

async function findStaff(id: number) {
  const [row] = await db.select(staffColumns).from(staffs).innerJoin(user, eq(staffs.userId, user.id)).where(eq(staffs.id, id))
  return row
}

export const adminStaffsRoute = new Hono<AuthEnv>()
  // 一覧：在籍中を先に、その中では追加した順
  .get('/', async (c) => {
    const rows = await db
      .select(staffColumns)
      .from(staffs)
      .innerJoin(user, eq(staffs.userId, user.id))
      .orderBy(desc(staffs.isActive), asc(staffs.id))
    return c.json(rows, 200)
  })

  // 1人分（スタッフ詳細の画面で使う）
  .get('/:id', validate('param', idParamSchema), async (c) => {
    const staff = await findStaff(c.req.valid('param').id)
    if (!staff) {
      return c.json({ message: 'スタッフが見つかりません' }, 404)
    }
    return c.json(staff, 200)
  })

  // 追加。アカウントは誰にも知らせないランダムなパスワードで作り、本人にパスワード設定（招待）のメールを送る（Q47）
  .post('/', validate('json', staffInputSchema), async (c) => {
    const { name, email } = c.req.valid('json')

    let staffId: number
    try {
      const staff = await createStaff({ name, email, password: randomBytes(32).toString('base64url') })
      staffId = staff.id
    } catch (error) {
      // お客様として登録済みのメールアドレスも、ここに来る
      if (error instanceof APIError && error.body?.code?.startsWith('USER_ALREADY_EXISTS')) {
        return c.json({ message: 'このメールアドレスはすでに登録されています' }, 409)
      }
      throw error
    }

    // 招待メールが送れなくても、スタッフの追加は取り消さない。
    // 本人がログイン画面の「パスワードを忘れた方」から設定し直せるため
    let invitationSent = true
    try {
      await auth.api.requestPasswordReset({ body: { email, redirectTo: STAFF_INVITATION_REDIRECT } })
    } catch (error) {
      console.error(error)
      invitationSent = false
    }

    return c.json({ ...(await findStaff(staffId))!, invitationSent }, 201)
  })

  // 編集（名前の変更、退職・復帰）
  .patch('/:id', validate('param', idParamSchema), validate('json', staffUpdateSchema), async (c) => {
    const { id } = c.req.valid('param')
    const input = c.req.valid('json')

    if (Object.keys(input).length === 0) {
      return c.json({ message: '変更する項目がありません' }, 400)
    }

    const [target] = await db.select({ userId: staffs.userId }).from(staffs).where(eq(staffs.id, id))
    if (!target) {
      return c.json({ message: 'スタッフが見つかりません' }, 404)
    }
    // 自分自身は退職にできない（最後の1人が自分を退職にすると、誰も管理画面に入れなくなるため）
    if (input.isActive === false && target.userId === c.var.user.id) {
      return c.json({ message: '自分自身を退職にはできません' }, 400)
    }

    await db.transaction(async (tx) => {
      await tx.update(staffs).set(input).where(eq(staffs.id, id))
      // 名前は user と staffs の2か所にあるので、一緒に変えてそろえる
      if (input.name !== undefined) {
        await tx.update(user).set({ name: input.name }).where(eq(user.id, target.userId))
      }
      // 退職にしたら、その人のセッションを削除する。ログイン中の画面からも、すぐに締め出される（Q48）
      if (input.isActive === false) {
        await tx.delete(session).where(eq(session.userId, target.userId))
      }
    })

    return c.json((await findStaff(id))!, 200)
  })
