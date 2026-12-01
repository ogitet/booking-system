import { Navigate, Outlet, useLocation } from 'react-router'
import { authClient } from '@/lib/auth-client'

// スタッフだけが見られる画面（管理画面）を囲む。
// これは「画面を見せない」ための仕組み。データを守っているのは API の requireAuth('staff') の方で、
// 画面のチェックはブラウザの開発者ツールなどで回避できるため、これだけに頼ってはいけない
export function RequireStaff() {
  const { data: session, isPending } = authClient.useSession()
  const location = useLocation()

  // ログイン状態を確認している間は何も表示しない
  if (isPending) return null

  if (!session) {
    // ログインしていなければ、ログインの後にこの画面へ戻ってくるようにする
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace />
  }
  if (session.user.role !== 'staff') {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}
