import { Link, Outlet } from 'react-router'
import { authClient } from '@/lib/auth-client'
import { Button, buttonVariants } from '@/components/ui/button'

// すべての画面で共通の枠（ヘッダーと本文）
export function RootLayout() {
  // ログイン中のユーザー。ログインしていなければ null
  const { data: session, isPending } = authClient.useSession()

  return (
    <div className="min-h-svh">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link to="/" className="font-heading text-lg font-semibold">
            Salon Booking
          </Link>
          {/* ログイン状態を確認している間は何も表示しない（表示がちらつかないように） */}
          {!isPending && (
            <nav className="flex items-center gap-2">
              {session ? (
                <>
                  <span className="text-sm text-muted-foreground">{session.user.name} さん</span>
                  <Button variant="ghost" size="sm" onClick={() => authClient.signOut()}>
                    ログアウト
                  </Button>
                </>
              ) : (
                <Link to="/sign-up" className={buttonVariants({ size: 'sm' })}>
                  会員登録
                </Link>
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
