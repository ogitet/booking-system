// 管理用の API（/api/admin/...）。ここに置いた API は、すべてスタッフ専用になる
import { Hono } from 'hono'
import { requireAuth, type AuthEnv } from '../../middleware/auth'
import { adminBusinessHoursRoute } from './business-hours'
import { adminClosuresRoute } from './closures'
import { adminReservationsRoute } from './reservations'
import { adminMenusRoute } from './menus'
import { adminStaffHolidaysRoute } from './staff-holidays'
import { adminStaffsRoute } from './staffs'

export const adminRoute = new Hono<AuthEnv>()
  // 入り口でまとめて権限をチェックする。この下の API に個別のチェックを書く必要はない
  .use(requireAuth('staff'))
  .route('/reservations', adminReservationsRoute)
  .route('/menus', adminMenusRoute)
  .route('/business-hours', adminBusinessHoursRoute)
  .route('/closures', adminClosuresRoute)
  .route('/staffs', adminStaffsRoute)
  .route('/staffs', adminStaffHolidaysRoute)
