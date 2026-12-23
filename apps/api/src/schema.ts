// テーブルの定義。設計の詳細と理由は docs/db-design.md を参照
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  time,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core'
import { user } from './auth-schema.js'

// Better Auth のテーブルもここから使えるようにする（drizzle-kit と Better Auth はこのファイルを読む）
export * from './auth-schema.js'

// すべてのテーブルに入れる作成日時と更新日時
const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}

// 自動の連番の主キー
const id = () => integer('id').primaryKey().generatedAlwaysAsIdentity()

export const customers = pgTable('customers', {
  id: id(),
  name: text('name').notNull(),
  tel: text('tel').notNull(),
  // 会員の場合だけ入る。電話・来店のお客様は空
  userId: text('user_id')
    .unique()
    .references(() => user.id),
  ...timestamps,
})

export const staffs = pgTable('staffs', {
  id: id(),
  name: text('name').notNull(),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => user.id),
  isActive: boolean('is_active').notNull().default(true),
  ...timestamps,
})

export const staffHolidays = pgTable(
  'staff_holidays',
  {
    id: id(),
    staffId: integer('staff_id')
      .notNull()
      .references(() => staffs.id),
    date: date('date').notNull(),
    ...timestamps,
  },
  (t) => [unique().on(t.staffId, t.date)],
)

export const menus = pgTable(
  'menus',
  {
    id: id(),
    name: text('name').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    price: integer('price').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    // 業務ルール：所要時間は30分単位
    check('menus_duration_30min', sql`${t.durationMinutes} > 0 AND ${t.durationMinutes} % 30 = 0`),
    check('menus_price_non_negative', sql`${t.price} >= 0`),
  ],
)

export const reservations = pgTable(
  'reservations',
  {
    id: id(),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id),
    menuId: integer('menu_id')
      .notNull()
      .references(() => menus.id),
    staffId: integer('staff_id')
      .notNull()
      .references(() => staffs.id),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    // 予約した時点のメニューの所要時間から計算した値
    endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
    // 予約した時点のメニューの料金
    price: integer('price').notNull(),
    // 空ならキャンセルされていない
    canceledAt: timestamp('canceled_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    check('reservations_ended_after_started', sql`${t.endedAt} > ${t.startedAt}`),
    // マイページの予約履歴
    index('reservations_customer_id_idx').on(t.customerId),
    // 店舗の予約一覧
    index('reservations_started_at_idx').on(t.startedAt),
    // 排他制約（ダブルブッキングの防止）は Drizzle で書けないため、マイグレーションに SQL で追加している
  ],
)

export const businessHours = pgTable(
  'business_hours',
  {
    id: id(),
    // 0=日曜〜6=土曜
    dayOfWeek: integer('day_of_week').notNull().unique(),
    isOpen: boolean('is_open').notNull(),
    // 定休日は空
    startedAt: time('started_at'),
    endedAt: time('ended_at'),
    ...timestamps,
  },
  (t) => [
    check('business_hours_day_of_week_range', sql`${t.dayOfWeek} BETWEEN 0 AND 6`),
    // 営業日なら開店・閉店の時刻が必須で、閉店は開店より後
    check(
      'business_hours_open_has_times',
      sql`NOT ${t.isOpen} OR (${t.startedAt} IS NOT NULL AND ${t.endedAt} IS NOT NULL AND ${t.endedAt} > ${t.startedAt})`,
    ),
  ],
)

export const closures = pgTable('closures', {
  id: id(),
  date: date('date').notNull().unique(),
  ...timestamps,
})
