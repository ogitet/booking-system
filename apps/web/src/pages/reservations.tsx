import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { z } from 'zod'
import { todayInTokyo } from '@booking/api/schemas/closure'
import { authClient } from '@/lib/auth-client'
import { api, readErrorMessage } from '@/lib/api'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const tokyoDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' })
const tokyoTime = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit',
})
const phone = import.meta.env.VITE_SALON_PHONE

async function loadReservations(date?: string) {
  if (date) {
    const res = await api.admin.reservations.$get({ query: { date } })
    if (!res.ok) throw new Error(await readErrorMessage(res, '予約一覧を取得できませんでした'))
    return res.json()
  }
  const res = await api.reservations.$get()
  if (!res.ok) throw new Error(await readErrorMessage(res, '予約履歴を取得できませんでした'))
  return (await res.json()).map(row => ({ ...row, name: null, tel: null }))
}

export function ReservationsPage({ admin = false }: { admin?: boolean }) {
  const { data: session } = authClient.useSession()
  const [params, setParams] = useSearchParams()
  const today = todayInTokyo()
  const date = z.iso.date().safeParse(params.get('date')).data ?? today
  const cache = useQueryClient()
  const list = useQuery({
    queryKey: ['reservations', session?.user.id, admin ? date : 'me'],
    queryFn: () => loadReservations(admin ? date : undefined),
    refetchInterval: 60_000,
  })
  const cancel = useMutation({
    mutationFn: async (id: number) => {
      const routes = admin ? api.admin.reservations : api.reservations
      const res = await routes[':id'].cancel.$patch({ param: { id: String(id) } })
      if (!res.ok) throw new Error(await readErrorMessage(res, 'キャンセルに失敗しました'))
    },
    onSettled: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['reservations'] }),
        cache.invalidateQueries({ queryKey: ['availability'] }),
      ])
    },
  })

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{admin ? '予約一覧' : '予約履歴'}</h1>
        <Link className={buttonVariants()} to={admin ? '/admin/booking/menus' : '/booking/menus'}>{admin ? '予約登録' : '新しく予約'}</Link>
      </div>
      {admin && (
        <Input type="date" className="w-fit" aria-label="予約日" value={date}
          onChange={event => setParams({ date: event.target.value })} />
      )}
      {list.isPending && <p>読み込んでいます…</p>}
      {list.error && <p role="alert">{list.error.message}</p>}
      {cancel.error && <p role="alert">{cancel.error.message}</p>}
      {list.data?.length === 0 && <p>予約はありません。</p>}
      {list.data?.map(row => {
        const start = new Date(row.startedAt)
        const day = tokyoDate.format(start)
        const label = `${day} ${tokyoTime.format(start)}〜${tokyoTime.format(new Date(row.endedAt))}`
        return (
          <article key={row.id} className="space-y-2 rounded-xl border p-4">
            <h2 className="font-semibold">{label}</h2>
            {row.tel && <p>{row.name} 様　<a className="underline" href={`tel:${row.tel}`}>{row.tel}</a></p>}
            <p>{row.menu} · {row.price.toLocaleString('ja-JP')}円　担当 {row.staff}</p>
            {row.canceledAt ? <p className="text-muted-foreground">キャンセル済み</p> :
              start.getTime() > list.dataUpdatedAt && (
                admin || day > today ? (
                  <Button variant="outline" disabled={cancel.isPending} onClick={() => {
                    if (window.confirm(`${label} の「${row.menu}」をキャンセルしますか？`)) cancel.mutate(row.id)
                  }}>予約をキャンセル</Button>
                ) : (
                  <p>当日のキャンセルは店舗へお電話ください。{phone && <a className="underline" href={`tel:${phone}`}>{phone}</a>}</p>
                )
              )}
          </article>
        )
      })}
    </section>
  )
}
