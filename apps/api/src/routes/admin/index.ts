// 管理用の API（/api/admin/...）。ここに置いた API は、すべてスタッフ専用になる
import { Hono } from 'hono'
import { requireAuth, type AuthEnv } from '../../middleware/auth'
import { adminBusinessHoursRoute } from './business-hours'
import { adminClosuresRoute } from './closures'
import { adminMenusRoute } from './menus'

export const adminRoute = new Hono<AuthEnv>()
  // 入り口でまとめて権限をチェックする。この下の API に個別のチェックを書く必要はない
  .use(requireAuth('staff'))
  .route('/menus', adminMenusRoute)
  .route('/business-hours', adminBusinessHoursRoute)
  .route('/closures', adminClosuresRoute)
