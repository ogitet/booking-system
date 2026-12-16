import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'

// 管理画面の入り口（仮）。6-5 で管理画面のレイアウト（メニューなど）に置き換える
export function AdminHomePage() {
  return (
    <section className="space-y-4">
      <h1 className="font-heading text-2xl font-semibold">管理画面</h1>
      <nav className="flex flex-wrap gap-2">
        <Link to="/admin/menus" className={buttonVariants({ variant: 'outline' })}>
          メニュー管理
        </Link>
        <Link to="/admin/business-hours" className={buttonVariants({ variant: 'outline' })}>
          営業時間・定休日
        </Link>
        <Link to="/admin/staffs" className={buttonVariants({ variant: 'outline' })}>
          スタッフ管理
        </Link>
      </nav>
    </section>
  )
}
