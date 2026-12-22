import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { telSchema } from '@booking/api/schemas/customer'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'
import { api, readErrorMessage } from '@/lib/api'
import { useBookingPath, useMenus, useStaffs } from '@/lib/booking'

export function BookingConfirmPage() {
  const { data: session } = authClient.useSession()
  const path = useBookingPath()
  const admin = path === '/admin/booking'
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const cache = useQueryClient()
  const menus = useMenus()
  const staffs = useStaffs()
  const menu = menus.data?.find(row => String(row.id) === params.get('menuId'))
  const staff = staffs.data?.find(row => String(row.id) === params.get('staffId'))
  const date = params.get('date') ?? ''
  const time = params.get('time') ?? ''
  const back = new URLSearchParams(params)
  back.delete('date')
  back.delete('time')

  const customer = useQuery({
    enabled: !admin,
    queryKey: ['me', 'customer', session?.user.id],
    queryFn: async () => {
      const res = await api.me.customer.$get()
      if (res.status === 404) return null
      if (!res.ok) throw new Error('お客様情報を取得できませんでした')
      return res.json()
    },
  })

  const save = useMutation({
    mutationFn: async (form: FormData) => {
      if (!menu) throw new Error('メニューを選び直してください')
      const input = { date, time, menuId: menu.id, staffId: staff?.id }
      if (admin) {
        const name = String(form.get('name') ?? '').trim()
        const tel = telSchema.safeParse(form.get('tel'))
        if (!name) throw new Error('名前を入力してください')
        if (!tel.success) throw new Error(tel.error.issues[0].message)
        const res = await api.admin.reservations.$post({ json: { ...input, name, tel: tel.data } })
        if (!res.ok) throw new Error(await readErrorMessage(res, '予約できませんでした'))
        return res.json()
      }
      if (!customer.data) {
        const tel = telSchema.safeParse(form.get('tel'))
        if (!tel.success) throw new Error(tel.error.issues[0].message)
        const profile = await api.me.customer.$post({ json: { tel: tel.data } })
        if (!profile.ok && profile.status !== 409) throw new Error('電話番号を登録できませんでした')
        await customer.refetch()
      }
      const res = await api.reservations.$post({ json: input })
      if (!res.ok) throw new Error(await readErrorMessage(res, '予約できませんでした'))
      return res.json()
    },
    onSuccess: (reservation) => {
      void cache.invalidateQueries({ queryKey: ['availability'] })
      void cache.invalidateQueries({ queryKey: ['reservations'] })
      navigate(admin ? `/admin/reservations?date=${date}` : '/booking/complete', { replace: true, state: { reservationId: reservation.id } })
    },
  })

  const error = menus.error ?? staffs.error ?? customer.error
  if (error) return <p role="alert">{error.message}</p>
  if (menus.isPending || staffs.isPending || (!admin && customer.isPending)) return <p>読み込んでいます…</p>
  if (!menu || (params.has('staffId') && !staff) || !z.iso.date().safeParse(date).success ||
      !z.iso.time({ precision: -1 }).safeParse(time).success) {
    return <Link to={`${path}/menus`} className="underline">予約内容を選び直してください</Link>
  }

  return (
    <form className="mx-auto max-w-lg space-y-5" onSubmit={event => {
      event.preventDefault()
      save.mutate(new FormData(event.currentTarget))
    }}>
      <h1 className="text-2xl font-semibold">予約内容の確認</h1>
      <div className="space-y-2 rounded-xl border p-5">
        <p className="text-lg font-medium">{date}　{time}〜</p>
        <p>{menu.name}（{menu.durationMinutes}分） · {menu.price.toLocaleString('ja-JP')}円</p>
        <p>担当　{staff?.name ?? '指名なし'}</p>
      </div>
      {admin && <FormField label="お客様の名前" name="name" maxLength={100} required />}
      {(admin || !customer.data) && <FormField label="電話番号" name="tel" type="tel" required />}
      {!admin && <p className="text-sm">Webでのキャンセルは予約日の前日までです。</p>}
      {save.error && <p role="alert" className="text-destructive">{save.error.message}</p>}
      <div className="flex items-center justify-between">
        <Link className="underline" to={`${path}/date?${back}`}>日時を変更</Link>
        <Button type="submit" disabled={save.isPending}>{save.isPending ? '予約中…' : '予約を確定する'}</Button>
      </div>
    </form>
  )
}

export function BookingCompletePage() {
  const location = useLocation()
  if (!location.state?.reservationId) return <Navigate to="/mypage" replace />
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">予約が確定しました</h1>
      <Link className="mr-4 underline" to="/mypage">予約履歴を見る</Link>
      <Link className="underline" to="/">トップに戻る</Link>
    </section>
  )
}
