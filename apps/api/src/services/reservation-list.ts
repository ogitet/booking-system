import { and, asc, desc, eq, gt, gte, isNull, lt, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db.js'
import { customers, menus, reservations, staffs } from '../schema.js'

export const reservationParam = z.object({ id: z.coerce.number().int().positive().max(2147483647) })

const fields = {
  id: reservations.id,
  startedAt: reservations.startedAt,
  endedAt: reservations.endedAt,
  price: reservations.price,
  canceledAt: reservations.canceledAt,
  menu: menus.name,
  staff: staffs.name,
}

export function customerHistory(userId: string) {
  return db.select(fields).from(reservations)
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(menus, eq(menus.id, reservations.menuId))
    .innerJoin(staffs, eq(staffs.id, reservations.staffId))
    .where(eq(customers.userId, userId))
    .orderBy(desc(reservations.startedAt))
}

export function shopReservations(date: string) {
  const start = new Date(`${date}T00:00:00+09:00`)
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 1)
  return db.select({ ...fields, name: customers.name, tel: customers.tel }).from(reservations)
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(menus, eq(menus.id, reservations.menuId))
    .innerJoin(staffs, eq(staffs.id, reservations.staffId))
    .where(and(gte(reservations.startedAt, start), lt(reservations.startedAt, end)))
    .orderBy(asc(reservations.startedAt))
}

// 所有者と期限を UPDATE の条件に含め、同時に操作されても一度だけ取り消す。
export async function cancelReservation(id: number, actor: { userId: string } | 'staff') {
  const allowed = actor === 'staff'
    ? gt(reservations.startedAt, sql`now()`)
    : and(
        eq(reservations.customerId, db.select({ id: customers.id }).from(customers)
          .where(eq(customers.userId, actor.userId))),
        sql`(${reservations.startedAt} AT TIME ZONE 'Asia/Tokyo')::date > (now() AT TIME ZONE 'Asia/Tokyo')::date`,
      )
  const [row] = await db.update(reservations).set({ canceledAt: sql`now()` })
    .where(and(eq(reservations.id, id), isNull(reservations.canceledAt), allowed))
    .returning({ id: reservations.id })
  return row
}
