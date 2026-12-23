import { eq } from 'drizzle-orm'
import { createMiddleware } from 'hono/factory'
import { auth } from '../auth.js'
import { db } from '../db.js'
import { staffs } from '../schema.js'

type Session = typeof auth.$Infer.Session

// ミドルウェアを通ったあと、ハンドラーで c.var.user と c.var.session が使えるようにする型
export type AuthEnv = {
  Variables: {
    user: Session['user']
    session: Session['session']
  }
}

type Role = Session['user']['role']

// ログインしていることを確かめる。roles を渡すと、その役割のユーザーだけを通す
export const requireAuth = (...roles: Role[]) =>
  createMiddleware<AuthEnv>(async (c, next) => {
    // リクエストの Cookie から、セッションを取り出す
    const result = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!result) {
      // 401：ログインしていない
      return c.json({ message: 'ログインが必要です' }, 401)
    }
    if (roles.length > 0 && !roles.includes(result.user.role)) {
      // 403：ログインはしているが、権限がない
      return c.json({ message: 'この操作を行う権限がありません' }, 403)
    }
    if (result.user.role === 'staff') {
      // 退職したスタッフ（is_active = false）は、ログインしたままでも通さない（Q48）
      const [staff] = await db.select({ isActive: staffs.isActive }).from(staffs).where(eq(staffs.userId, result.user.id))
      if (!staff?.isActive) {
        return c.json({ message: 'この操作を行う権限がありません' }, 403)
      }
    }
    c.set('user', result.user)
    c.set('session', result.session)
    await next()
  })
