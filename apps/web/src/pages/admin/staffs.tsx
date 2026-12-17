import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { staffInputSchema } from '@booking/api/schemas/staff'
import type { z } from 'zod'
import { api, readErrorMessage } from '@/lib/api'
import { STAFFS_QUERY_KEY } from '@/lib/staff-query-keys'
import { FormField } from '@/components/form-field'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

type StaffInput = z.output<typeof staffInputSchema>
type FieldErrors = Partial<Record<keyof StaffInput, string>>

async function fetchStaffs() {
  const res = await api.admin.staffs.$get()
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'スタッフを読み込めませんでした'))
  }
  return res.json()
}

async function inviteStaff(input: StaffInput) {
  const res = await api.admin.staffs.$post({ json: input })
  if (res.status !== 201) {
    throw new Error(await readErrorMessage(res, 'スタッフを追加できませんでした'))
  }
  return res.json()
}

export function AdminStaffsPage() {
  const queryClient = useQueryClient()
  const { data: staffs, isPending, error } = useQuery({ queryKey: STAFFS_QUERY_KEY, queryFn: fetchStaffs })
  const [open, setOpen] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const mutation = useMutation({
    mutationFn: inviteStaff,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: STAFFS_QUERY_KEY })
      setOpen(false)
    },
  })

  function openInvite() {
    setFieldErrors({})
    mutation.reset()
    setOpen(true)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return

    const form = new FormData(event.currentTarget)
    const result = staffInputSchema.safeParse({
      name: form.get('name'),
      email: String(form.get('email') ?? '').trim(),
    })
    if (!result.success) {
      const errors = zodFieldErrors(result.error.issues)
      setFieldErrors(errors)
      mutation.reset()
      return
    }
    setFieldErrors({})
    mutation.mutate(result.data)
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-heading text-2xl font-semibold">スタッフ管理</h1>
        <Button onClick={openInvite}>スタッフを招待</Button>
      </div>

      {mutation.data && (
        mutation.data.invitationSent ? (
          <p role="status" className="text-sm">スタッフを追加し、招待メールを送信しました。</p>
        ) : (
          <p role="alert" className="text-sm text-destructive">
            スタッフは追加されましたが、招待メールを送信できませんでした。本人に、ログイン画面の「パスワードを忘れた方」から設定するようお伝えください。
          </p>
        )
      )}

      {staffs === undefined ? (
        isPending ? (
          <p className="text-muted-foreground">読み込んでいます…</p>
        ) : (
          <p role="alert" className="text-destructive">{error?.message}</p>
        )
      ) : (
        <>
          {error && <p role="alert" className="text-destructive">最新のスタッフ一覧を読み込めませんでした。</p>}
          {staffs.length === 0 ? (
            <p className="text-muted-foreground">スタッフはまだ登録されていません。</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>名前</TableHead>
                  <TableHead>メールアドレス</TableHead>
                  <TableHead>状態</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffs.map((staff) => (
                  <TableRow key={staff.id}>
                    <TableCell>
                      <Link to={`/admin/staffs/${staff.id}`} className="font-medium underline underline-offset-4">
                        {staff.name}
                      </Link>
                    </TableCell>
                    <TableCell>{staff.email}</TableCell>
                    <TableCell>
                      <Badge variant={staff.isActive ? 'default' : 'outline'}>{staff.isActive ? '在籍中' : '退職済み'}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </>
      )}

      <Dialog open={open} onOpenChange={(nextOpen) => {
        if (!mutation.isPending) setOpen(nextOpen)
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>スタッフを招待</DialogTitle>
            <DialogDescription>本人が招待メールからパスワードを設定します。</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField name="name" label="名前" autoComplete="off" error={fieldErrors.name} disabled={mutation.isPending} />
            <FormField name="email" label="メールアドレス" type="email" autoComplete="off" error={fieldErrors.email} disabled={mutation.isPending} />
            {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
            <DialogFooter>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? '招待しています…' : '招待する'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  )
}

function zodFieldErrors(issues: z.ZodError['issues']): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of issues) {
    const field = issue.path[0]
    if (field === 'name' || field === 'email') errors[field] ??= issue.message
  }
  return errors
}
