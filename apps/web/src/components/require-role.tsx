import { Navigate, Outlet, useLocation } from 'react-router'
import { authClient } from '@/lib/auth-client'

// 指定した権限で見られる画面を囲む。
// これは「画面を見せない」ための仕組み。データを守っているのは API の requireAuth の方で、
// 画面のチェックはブラウザの開発者ツールなどで回避できるため、これだけに頼ってはいけない
export function RequireRole({ role }: { role: 'customer' | 'staff' }) {
  const { data: session, isPending } = authClient.useSession()
  const location = useLocation()

  // ログイン状態を確認している間は何も表示しない
  if (isPending) return null

  if (!session) {
    // ログインしていなければ、ログインの後にこの画面へ戻ってくるようにする
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace />
  }
  if (session.user.role !== role) {
    return <Navigate to={role === 'customer' ? '/admin' : '/'} replace />
  }
  return <Outlet />
}
