import { Link, Outlet, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { authClient } from '@/lib/auth-client'
import { Button, buttonVariants } from '@/components/ui/button'

// すべての画面で共通の枠（ヘッダーと本文）
export function RootLayout() {
  // ログイン中のユーザー。ログインしていなければ null
  const { data: session, isPending } = authClient.useSession()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  async function handleSignOut() {
    await authClient.signOut()
    // 前のユーザーのデータ（予約履歴など）がキャッシュに残らないように、すべて消す
    queryClient.clear()
    navigate('/')
  }

  return (
    <div className="min-h-svh">
      <header className="border-b">
        <div className="mx-auto flex min-h-14 flex-wrap max-w-3xl items-center justify-between px-4">
          <Link to="/" className="font-heading text-lg font-semibold">
            Salon Booking
          </Link>
          {/* ログイン状態を確認している間は何も表示しない（表示がちらつかないように） */}
          {!isPending && (
            <nav className="flex items-center gap-2">
              {session ? (
                <>
                  {session.user.role === 'staff' && (
                    <Link to="/admin" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                      管理画面
                    </Link>
                  )}
                  {session.user.role === 'customer' && (
                    <Link to="/mypage" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                      マイページ
                    </Link>
                  )}
                  <span className="max-w-32 truncate text-sm text-muted-foreground">{session.user.name} さん</span>
                  <Button variant="ghost" size="sm" onClick={handleSignOut}>
                    ログアウト
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                    ログイン
                  </Link>
                  <Link to="/sign-up" className={buttonVariants({ size: 'sm' })}>
                    会員登録
                  </Link>
                </>
              )}
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
