// メニューの一覧（/api/menus）。お客様が予約のメニュー選択で使う。
// ログインしていなくても見られる（空き枠の確認まではログイン不要のため）
import { asc, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../db.js'
import { menus } from '../schema.js'

export const menusRoute = new Hono().get('/', async (c) => {
  const rows = await db
    // お客様に必要な項目だけを返す（is_active や作成日時は返さない）
    .select({ id: menus.id, name: menus.name, durationMinutes: menus.durationMinutes, price: menus.price })
    .from(menus)
    // 提供を停止したメニューは見せない
    .where(eq(menus.isActive, true))
    .orderBy(asc(menus.id))
  return c.json(rows, 200)
})
