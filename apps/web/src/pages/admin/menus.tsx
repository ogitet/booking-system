import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { InferResponseType } from 'hono/client'
import { DURATION_OPTIONS, menuInputSchema } from '@booking/api/schemas/menu'
import { z } from 'zod'
import { api, readErrorMessage } from '@/lib/api'
import { FormField } from '@/components/form-field'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

// 一覧の API が返すメニュー1件の型（API の型から自動で決まる）
type Menu = InferResponseType<typeof api.admin.menus.$get, 200>[number]
type MenuInput = z.output<typeof menuInputSchema>
type FieldErrors = Partial<Record<keyof MenuInput, string>>

// このデータのキャッシュの名前。読み込み（useQuery）と、古くなったことの知らせ（invalidateQueries）で同じものを使う
const MENUS_QUERY_KEY = ['admin', 'menus']

const yen = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' })

async function fetchMenus() {
  const res = await api.admin.menus.$get()
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'メニューを読み込めませんでした'))
  }
  return res.json()
}

// id があれば編集（PATCH）、なければ追加（POST）
async function saveMenu({ id, input }: { id?: number; input: MenuInput }) {
  const res =
    id === undefined
      ? await api.admin.menus.$post({ json: input })
      : await api.admin.menus[':id'].$patch({ param: { id: String(id) }, json: input })
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, '保存できませんでした。時間をおいてもう一度お試しください'))
  }
  return res.json()
}

// フォームの値は文字列で届くので、数値の項目は数値に直す。空欄は「未入力」として扱う（Number('') は 0 になってしまうため）
function toNumber(value: FormDataEntryValue | null) {
  return value === null || value === '' ? undefined : Number(value)
}

export function AdminMenusPage() {
  const { data: menus, isPending, error } = useQuery({ queryKey: MENUS_QUERY_KEY, queryFn: fetchMenus })

  // ダイアログの状態。menu が null なら「追加」、メニューが入っていれば「編集」
  // 閉じるときは open だけを false にする（閉じるアニメーションの間に、タイトルが「追加」に変わって見えないように）
  const [dialog, setDialog] = useState<{ open: boolean; menu: Menu | null }>({ open: false, menu: null })

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-semibold">メニュー管理</h1>
        <Button onClick={() => setDialog({ open: true, menu: null })}>メニューを追加</Button>
      </div>

      {menus === undefined ? (
        // データがない：読み込み中か、エラーか
        isPending ? (
          <p className="text-muted-foreground">読み込んでいます…</p>
        ) : (
          <p role="alert" className="text-destructive">
            {error?.message}
          </p>
        )
      ) : (
        // データがある：注意の文（error があるときだけ）→ 空の案内 か 表
        <>
          {error && (
            <p role="alert" className="mb-2 text-destructive">
              最新の状態を読み込めませんでした。時間をおいてもう一度お試しください。
            </p>
          )}
          {menus.length === 0 ? (
            <p className="text-muted-foreground">メニューはまだありません。「メニューを追加」から登録してください。</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>メニュー名</TableHead>
                  <TableHead>所要時間</TableHead>
                  <TableHead className="text-right">料金</TableHead>
                  <TableHead>状態</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {menus.map((menu) => (
                  <TableRow key={menu.id} className={menu.isActive ? undefined : 'text-muted-foreground'}>
                    <TableCell>{menu.name}</TableCell>
                    <TableCell>{menu.durationMinutes}分</TableCell>
                    <TableCell className="text-right">{yen.format(menu.price)}</TableCell>
                    <TableCell>
                      <Badge variant={menu.isActive ? 'default' : 'outline'}>{menu.isActive ? '提供中' : '提供停止中'}</Badge>
                    </TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button variant="outline" size="sm" onClick={() => setDialog({ open: true, menu })}>
                        編集
                      </Button>
                      <ToggleActiveButton menu={menu} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </>
      )}

      <Dialog open={dialog.open} onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog.menu ? 'メニューを編集' : 'メニューを追加'}</DialogTitle>
          </DialogHeader>
          {/* ダイアログを閉じるとフォームは消える。次に開いたときは、入力欄もエラーも最初の状態から始まる */}
          <MenuForm menu={dialog.menu} onSaved={() => setDialog((prev) => ({ ...prev, open: false }))} />
        </DialogContent>
      </Dialog>
    </section>
  )
}

function MenuForm({ menu, onSaved }: { menu: Menu | null; onSaved: () => void }) {
  const queryClient = useQueryClient()
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

  const mutation = useMutation({
    mutationFn: saveMenu,
    onSuccess: async () => {
      // 「メニュー一覧のキャッシュは古くなった」と知らせる。一覧を表示している画面が自動で読み込み直す
      await queryClient.invalidateQueries({ queryKey: MENUS_QUERY_KEY })
      onSaved()
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    // API と同じ入力ルール（menuInputSchema）でチェックする
    const result = menuInputSchema.safeParse({
      name: formData.get('name'),
      durationMinutes: toNumber(formData.get('durationMinutes')),
      price: toNumber(formData.get('price')),
    })
    if (!result.success) {
      const errors: FieldErrors = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof MenuInput
        errors[field] ??= issue.message
      }
      setFieldErrors(errors)
      return
    }
    setFieldErrors({})
    mutation.mutate({ id: menu?.id, input: result.data })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormField name="name" label="メニュー名" defaultValue={menu?.name} error={fieldErrors.name} />

      <div className="space-y-2">
        <Label htmlFor="durationMinutes">所要時間</Label>
        <Select
          name="durationMinutes"
          defaultValue={menu?.durationMinutes ?? null}
          items={DURATION_OPTIONS.map((minutes) => ({ value: minutes, label: `${minutes}分` }))}
        >
          <SelectTrigger
            id="durationMinutes"
            className="w-full"
            aria-invalid={fieldErrors.durationMinutes ? true : undefined}
            aria-describedby={fieldErrors.durationMinutes ? 'durationMinutes-error' : undefined}
          >
            <SelectValue placeholder="選んでください" />
          </SelectTrigger>
          <SelectContent>
            {DURATION_OPTIONS.map((minutes) => (
              <SelectItem key={minutes} value={minutes}>
                {minutes}分
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {fieldErrors.durationMinutes && (
          <p id="durationMinutes-error" className="text-sm text-destructive">
            {fieldErrors.durationMinutes}
          </p>
        )}
      </div>

      <FormField
        name="price"
        label="料金（円）"
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        defaultValue={menu?.price}
        error={fieldErrors.price}
      />

      {mutation.error && (
        <p role="alert" className="text-sm text-destructive">
          {mutation.error.message}
        </p>
      )}

      <DialogFooter>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? '保存しています…' : '保存'}
        </Button>
      </DialogFooter>
    </form>
  )
}

// 提供の停止・再開のボタン。押すと isActive を反対にして、一覧を読み込み直す
function ToggleActiveButton({ menu }: { menu: Menu }) {
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await api.admin.menus[':id'].$patch({
        param: { id: String(menu.id) },
        json: { isActive: !menu.isActive },
      })
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, '状態を変更できませんでした。時間をおいてもう一度お試しください'))
      }
      return res.json()
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MENUS_QUERY_KEY })
    },
  })

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
        {menu.isActive ? '停止' : '再開'}
      </Button>

      {mutation.error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {mutation.error.message}
        </p>
      )}
    </>
  )
}
