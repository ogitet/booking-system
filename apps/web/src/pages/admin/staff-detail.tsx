import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { staffUpdateSchema } from '@booking/api/schemas/staff'
import type { z } from 'zod'
import { api, readErrorMessage } from '@/lib/api'
import { authClient } from '@/lib/auth-client'
import { STAFFS_QUERY_KEY, staffQueryKey } from '@/lib/staff-query-keys'
import { FormField } from '@/components/form-field'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { StaffHolidaysCard } from './staff-holidays-card'

type StaffUpdate = z.output<typeof staffUpdateSchema>

async function fetchStaff(id: string) {
  const res = await api.admin.staffs[':id'].$get({ param: { id } })
  if (res.status !== 200) {
    throw new Error(await readErrorMessage(res, 'スタッフ情報を読み込めませんでした'))
  }
  return res.json()
}

async function updateStaff(id: string, input: StaffUpdate) {
  const res = await api.admin.staffs[':id'].$patch({ param: { id }, json: input })
  if (res.status !== 200) {
    throw new Error(await readErrorMessage(res, 'スタッフ情報を更新できませんでした'))
  }
  return res.json()
}

export function AdminStaffDetailPage() {
  const { id = '' } = useParams()
  const staffId = Number(id)
  const validId = /^\d+$/.test(id) && staffId > 0 && staffId <= 2_147_483_647
  // URL の表記が違っても、同じスタッフのキャッシュを使う
  const canonicalId = String(staffId)
  const { data: staff, isPending, error } = useQuery({
    queryKey: staffQueryKey(canonicalId),
    queryFn: () => fetchStaff(canonicalId),
    enabled: validId,
  })

  return (
    <section className="space-y-4">
      <Link to="/admin/staffs" className="text-sm underline underline-offset-4">スタッフ一覧へ戻る</Link>
      <h1 className="font-heading text-2xl font-semibold">スタッフ詳細</h1>
      {!validId ? (
        <p role="alert" className="text-destructive">スタッフ ID が正しくありません。</p>
      ) : staff ? (
        <>
          {error && <p role="alert" className="text-destructive">最新のスタッフ情報を読み込めませんでした。</p>}
          <StaffProfile key={staff.id} staff={staff} />
          <StaffHolidaysCard key={`holidays-${staff.id}`} staffId={canonicalId} />
        </>
      ) : isPending ? (
        <p className="text-muted-foreground">読み込んでいます…</p>
      ) : (
        <p role="alert" className="text-destructive">{error?.message}</p>
      )}
    </section>
  )
}

function StaffProfile({ staff }: { staff: Awaited<ReturnType<typeof fetchStaff>> }) {
  const queryClient = useQueryClient()
  const { data: session, refetch: refetchSession } = authClient.useSession()
  const isSelf = session?.user.email === staff.email
  const id = String(staff.id)
  const [name, setName] = useState(staff.name)
  const [nameError, setNameError] = useState<string>()
  const [nextIsActive, setNextIsActive] = useState<boolean | null>(null)

  const mutation = useMutation({
    mutationFn: (input: StaffUpdate) => updateStaff(id, input),
    onSuccess: async (updated, input) => {
      queryClient.setQueryData(staffQueryKey(id), updated)
      setNextIsActive(null)
      if (input.name !== undefined) {
        setName(updated.name)
        if (isSelf) await refetchSession()
      }
      await queryClient.invalidateQueries({ queryKey: STAFFS_QUERY_KEY, exact: true })
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return
    const result = staffUpdateSchema.safeParse({ name })
    if (!result.success) {
      setNameError(result.error.issues[0]?.message)
      return
    }
    setNameError(undefined)
    if (result.data.name !== staff.name) mutation.mutate(result.data)
  }

  const restoring = nextIsActive ?? mutation.variables?.isActive
  const statusAction = restoring ? '復帰させる' : '退職にする'
  const updatingName = mutation.variables?.name !== undefined

  return (
    <>
      <Card>
        <CardHeader><CardTitle>スタッフ情報</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <dl className="space-y-3">
            <div>
              <dt className="text-muted-foreground">メールアドレス</dt>
              <dd className="break-all">{staff.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">在籍状況</dt>
              <dd><Badge variant={staff.isActive ? 'default' : 'outline'}>{staff.isActive ? '在籍中' : '退職済み'}</Badge></dd>
            </div>
          </dl>

          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            <FormField
              name="name"
              label="名前"
              value={name}
              disabled={mutation.isPending}
              error={nameError}
              onChange={(event) => {
                setName(event.target.value)
                setNameError(undefined)
                mutation.reset()
              }}
            />
            {updatingName && mutation.error && <p role="alert" className="text-destructive">{mutation.error.message}</p>}
            {updatingName && mutation.isSuccess && <p role="status">名前を保存しました。</p>}
            <Button type="submit" disabled={mutation.isPending || name.trim() === staff.name}>
              {mutation.isPending && updatingName ? '保存しています…' : '名前を保存'}
            </Button>
          </form>

          {isSelf ? (
            <p className="text-muted-foreground">自分自身を退職にはできません。</p>
          ) : (
            <Button
              type="button"
              variant={staff.isActive ? 'destructive' : 'outline'}
              disabled={mutation.isPending}
              onClick={() => {
                mutation.reset()
                setNextIsActive(!staff.isActive)
              }}
            >
              {staff.isActive ? '退職にする' : '復帰させる'}
            </Button>
          )}
          {!updatingName && mutation.isSuccess && (
            <p role="status">{mutation.data.isActive ? '在籍中に戻しました。' : '退職にしました。'}</p>
          )}
        </CardContent>
      </Card>

      <Dialog open={nextIsActive !== null} onOpenChange={(open) => {
        if (!open && !mutation.isPending) setNextIsActive(null)
      }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{staff.name}さんを{restoring ? '復帰させますか？' : '退職にしますか？'}</DialogTitle>
            <DialogDescription>
              {restoring
                ? 'このスタッフは管理画面に再びログインできるようになります。'
                : 'このスタッフはログアウトされ、管理画面にログインできなくなります。'}
            </DialogDescription>
          </DialogHeader>
          {!updatingName && mutation.error && <p role="alert" className="text-destructive">{mutation.error.message}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => setNextIsActive(null)}>
              キャンセル
            </Button>
            <Button
              type="button"
              variant={restoring ? 'default' : 'destructive'}
              disabled={mutation.isPending}
              onClick={() => {
                if (nextIsActive !== null && !mutation.isPending) mutation.mutate({ isActive: nextIsActive })
              }}
            >
              {mutation.isPending ? '更新しています…' : statusAction}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
