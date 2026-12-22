import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'

export function HomePage() {
  return (
    <section className="space-y-4">
      <h1 className="font-heading text-2xl font-semibold">ご予約</h1>
      <p className="text-muted-foreground">ログイン前でも30日先までの空き状況を確認できます。</p>
      <Link to="/booking/menus" className={buttonVariants()}>メニューを選ぶ</Link>
    </section>
  )
}
