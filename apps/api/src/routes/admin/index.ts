// 管理用の API（/api/admin/...）。ここに置いた API は、すべてスタッフ専用になる
import { Hono } from 'hono'
import { requireAuth, type AuthEnv } from '../../middleware/auth.js'
import { adminBusinessHoursRoute } from './business-hours.js'
import { adminClosuresRoute } from './closures.js'
import { adminReservationsRoute } from './reservations.js'
import { availabilityFor } from '../availability.js'
import { adminMenusRoute } from './menus.js'
import { adminStaffHolidaysRoute } from './staff-holidays.js'
import { adminStaffsRoute } from './staffs.js'

export const adminRoute = new Hono<AuthEnv>()
  // 入り口でまとめて権限をチェックする。この下の API に個別のチェックを書く必要はない
  .use(requireAuth('staff'))
  .route('/availability', availabilityFor('shop'))
  .route('/reservations', adminReservationsRoute)
  .route('/menus', adminMenusRoute)
  .route('/business-hours', adminBusinessHoursRoute)
  .route('/closures', adminClosuresRoute)
  .route('/staffs', adminStaffsRoute)
  .route('/staffs', adminStaffHolidaysRoute)
