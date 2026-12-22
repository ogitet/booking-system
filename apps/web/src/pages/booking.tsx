import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams, useMatch } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { todayInTokyo } from '@booking/api/schemas/closure'
import { api, readErrorMessage } from '@/lib/api'

const choice = 'flex items-center justify-between gap-4 rounded-xl border p-4 hover:bg-muted'
const heading = 'font-heading text-2xl font-semibold'

export function useBookingPath() {
  return useMatch('/admin/*') ? '/admin/booking' : '/booking'
}

export function useMenus() {
  return useQuery({
    queryKey: ['menus'],
    queryFn: async () => {
      const res = await api.menus.$get()
      if (!res.ok) throw new Error(await readErrorMessage(res, 'メニューを読み込めませんでした'))
      return res.json()
    },
  })
}

export function useStaffs() {
  return useQuery({
    queryKey: ['staffs'],
    queryFn: async () => {
      const res = await api.staffs.$get()
      if (!res.ok) throw new Error(await readErrorMessage(res, 'スタッフを読み込めませんでした'))
      return res.json()
    },
  })
}

export function BookingMenusPage() {
  const path = useBookingPath()
  const menus = useMenus()
  return (
    <section className="space-y-4">
      <h1 className={heading}>メニューを選択</h1>
      {menus.isPending && <p>読み込んでいます…</p>}
      {menus.error && <p role="alert">{menus.error.message}</p>}
      {menus.data?.length === 0 && <p>現在予約できるメニューはありません。</p>}
      {menus.data?.map(menu => (
        <Link key={menu.id} to={`${path}/staffs?menuId=${menu.id}`} className={choice}>
          <span className="min-w-0 break-all font-medium">{menu.name}</span>
          <span className="flex shrink-0 items-center gap-2 text-sm">
            {menu.durationMinutes}分 · {menu.price.toLocaleString('ja-JP')}円
            <ChevronRight size={18} />
          </span>
        </Link>
      ))}
    </section>
  )
}

export function BookingStaffsPage() {
  const path = useBookingPath()
  const [params] = useSearchParams()
  const menus = useMenus()
  const staffs = useStaffs()
  const menu = menus.data?.find(item => String(item.id) === params.get('menuId'))
  const error = menus.error ?? staffs.error

  return (
    <section className="space-y-4">
      <Link to={`${path}/menus`} className="text-sm underline">メニューを選び直す</Link>
      <h1 className={heading}>スタッフを選択</h1>
      {error && <p role="alert">{error.message}</p>}
      {(menus.isPending || staffs.isPending) && <p>読み込んでいます…</p>}
      {menus.data && !menu && <p>メニューを選び直してください。</p>}
      {menu && staffs.data && (
        <>
          <p className="break-all">{menu.name}（{menu.durationMinutes}分）</p>
          {staffs.data.length === 0 ? (
            <p>現在予約できるスタッフはいません。</p>
          ) : (
            <Link to={`${path}/date?menuId=${menu.id}`} className={choice}>
              指名なし <ChevronRight size={18} />
            </Link>
          )}
          {staffs.data.map(staff => (
            <Link key={staff.id} to={`${path}/date?menuId=${menu.id}&staffId=${staff.id}`} className={choice}>
              <span className="break-all">{staff.name}</span>
              <ChevronRight size={18} />
            </Link>
          ))}
        </>
      )}
    </section>
  )
}

export function BookingDatePage() {
  const path = useBookingPath()
  const [params] = useSearchParams()
  const menus = useMenus()
  const staffs = useStaffs()
  const menu = menus.data?.find(item => String(item.id) === params.get('menuId'))
  const staff = staffs.data?.find(item => String(item.id) === params.get('staffId'))
  const invalidStaff = params.has('staffId') && !staff
  const error = menus.error ?? staffs.error

  return (
    <section className="space-y-4">
      <Link className="text-sm underline" to={menu ? `${path}/staffs?menuId=${menu.id}` : `${path}/menus`}>
        {menu ? 'スタッフを選び直す' : 'メニューを選び直す'}
      </Link>
      <h1 className={heading}>空き状況</h1>
      {error && <p role="alert">{error.message}</p>}
      {(menus.isPending || staffs.isPending) && <p>読み込んでいます…</p>}
      {menus.data && staffs.data && (
        !menu || invalidStaff ? <p>予約内容を選び直してください。</p> : (
          <>
            <p className="break-all">{menu.name}（{menu.durationMinutes}分） · {staff?.name ?? '指名なし'}</p>
            <Availability menuId={String(menu.id)} staffId={staff?.id.toString()} />
          </>
        )
      )}
    </section>
  )
}

function Availability({ menuId, staffId }: { menuId: string; staffId?: string }) {
  const path = useBookingPath()
  const [params] = useSearchParams()
  const week = Math.max(0, ['0', '1', '2', '3', '4'].indexOf(params.get('week') ?? '0'))
  const start = new Date(todayInTokyo())
  start.setUTCDate(start.getUTCDate() + week * 7)
  const startDate = start.toISOString().slice(0, 10)
  function weekLink(offset: number) {
    const next = new URLSearchParams(params)
    next.set('week', String(week + offset))
    return '?' + next.toString()
  }
  const query = { menuId, startDate, ...(staffId && { staffId }) }
  const slots = useQuery({
    queryKey: ['availability', path, query],
    queryFn: async () => {
      const endpoint = path === '/booking' ? api.availability : api.admin.availability
      const res = await endpoint.$get({ query })
      if (!res.ok) throw new Error(await readErrorMessage(res, '空き状況を読み込めませんでした'))
      return res.json()
    },
  })

  return (
    <>
      <nav aria-label="週の切り替え" className="flex justify-between text-sm underline">
        {week > 0 && <Link to={weekLink(-1)}>前の週</Link>}
        {week < 4 && <Link className="ml-auto" to={weekLink(1)}>次の週</Link>}
      </nav>
      {slots.isPending && <p>読み込んでいます…</p>}
      {slots.error && <p role="alert">{slots.error.message}</p>}
      <ul className="divide-y">
        {slots.data?.map(day => (
          <li key={day.date} className="py-3">
            <h2 className="font-medium">{day.date}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {!day.slots.length && <span className="text-muted-foreground">空きなし</span>}
              {day.slots.map(time => {
                const next = new URLSearchParams({ menuId, date: day.date, time, week: String(week) })
                if (staffId) next.set('staffId', staffId)
                return (
                  <Link key={time} to={`${path}/confirm?${next}`}
                    className="rounded-lg border px-3 py-2 hover:bg-muted">
                    {time}
                  </Link>
                )
              })}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
