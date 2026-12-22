import { NavLink, Outlet } from 'react-router'
import { buttonVariants } from '@/components/ui/button'

const links = [
  { to: 'reservations', label: '予約一覧' },
  { to: 'menus', label: 'メニュー管理' },
  { to: 'business-hours', label: '営業時間・定休日' },
  { to: 'staffs', label: 'スタッフ管理' },
]

export function AdminLayout() {
  return (
    <>
      <nav aria-label="店舗管理" className="mb-6 flex flex-wrap gap-2 border-b pb-4">
        {links.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              buttonVariants({ variant: isActive ? 'default' : 'outline', className: 'min-h-11' })
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  )
}
