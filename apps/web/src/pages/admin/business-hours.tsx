import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { InferResponseType } from 'hono/client'
import { businessHoursInputSchema, DAY_OF_WEEK_LABELS, TIME_OPTIONS } from '@booking/api/schemas/business-hours'
import { closureInputSchema, todayInTokyo } from '@booking/api/schemas/closure'
import { api, readErrorMessage } from '@/lib/api'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

type BusinessDay = InferResponseType<typeof api.admin['business-hours']['$get'], 200>[number]
type Closure = InferResponseType<typeof api.admin.closures.$get, 200>[number]

const BUSINESS_HOURS_QUERY_KEY = ['admin', 'business-hours']
const CLOSURES_QUERY_KEY = ['admin', 'closures']

// 営業日に切り替えたとき、時刻が空なら入れておく値
const DEFAULT_OPEN = { startedAt: '10:00', endedAt: '19:00' }

const TIME_ITEMS = TIME_OPTIONS.map((time) => ({ value: time, label: time }))

async function fetchBusinessHours() {
  const res = await api.admin['business-hours'].$get()
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, '営業時間を読み込めませんでした'))
  }
  return res.json()
}

async function saveBusinessHours(days: BusinessDay[]) {
  const res = await api.admin['business-hours'].$put({ json: days })
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, '保存できませんでした。時間をおいてもう一度お試しください'))
  }
  return res.json()
}

async function fetchClosures() {
  const res = await api.admin.closures.$get()
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, '臨時休業日を読み込めませんでした'))
  }
  return res.json()
}

// "2026-12-31" → "2026年12月31日（木）"。
// 曜日は UTC として計算する（"2026-12-31" を日本時間の Date にすると、環境によって日付がずれることがあるため）
function formatDate(date: string) {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return `${year}年${month}月${day}日（${DAY_OF_WEEK_LABELS[dayOfWeek]}）`
}

export function AdminBusinessHoursPage() {
  return (
    <section className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">営業時間・定休日</h1>
      <BusinessHoursCard />
      <ClosuresCard />
    </section>
  )
}

// ---------------- 営業時間・定休日 ----------------

function BusinessHoursCard() {
  const { data: days, isPending, error } = useQuery({
    queryKey: BUSINESS_HOURS_QUERY_KEY,
    queryFn: fetchBusinessHours,
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>営業時間・定休日</CardTitle>
        <CardDescription>曜日ごとの営業時間です。定休日はスイッチを切ってください。</CardDescription>
      </CardHeader>
      <CardContent>
        {days === undefined ? (
          isPending ? (
            <p className="text-muted-foreground">読み込んでいます…</p>
          ) : (
            <p role="alert" className="text-destructive">
              {error?.message}
            </p>
          )
        ) : (
          // データが読み込めてから表示する。フォームは、この値を「編集中の値」の初期値として1回だけコピーする
          <BusinessHoursForm initialDays={days} />
        )}
      </CardContent>
    </Card>
  )
}

function BusinessHoursForm({ initialDays }: { initialDays: BusinessDay[] }) {
  const queryClient = useQueryClient()
  // 編集中の値。useQuery のデータとは別に持つ（裏で読み込み直しが起きても、入力中の値が消えないように）
  const [days, setDays] = useState(initialDays)
  // エラーは「0.endedAt」（日曜の閉店時刻）のような path ごとに持つ
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const mutation = useMutation({
    mutationFn: saveBusinessHours,
    onSuccess: async (saved) => {
      // サーバーが保存した値（定休日の時刻は空になっている）に合わせる
      setDays(saved)
      await queryClient.invalidateQueries({ queryKey: BUSINESS_HOURS_QUERY_KEY })
    },
  })

  function updateDay(dayOfWeek: number, changes: Partial<BusinessDay>) {
    setDays((prev) => prev.map((day) => (day.dayOfWeek === dayOfWeek ? { ...day, ...changes } : day)))
    // 何か変えたら、「保存しました」の表示を消す
    mutation.reset()
  }

  function toggleOpen(day: BusinessDay, isOpen: boolean) {
    updateDay(day.dayOfWeek, {
      isOpen,
      // 営業日にしたときに時刻が空なら、よくある時刻を入れておく（毎回2つ選ぶ手間を省く）
      startedAt: day.startedAt ?? (isOpen ? DEFAULT_OPEN.startedAt : null),
      endedAt: day.endedAt ?? (isOpen ? DEFAULT_OPEN.endedAt : null),
    })
  }

  function handleSave() {
    // API と同じ入力ルールでチェックする
    const result = businessHoursInputSchema.safeParse(days)
    if (!result.success) {
      const errors: Record<string, string> = {}
      for (const issue of result.error.issues) {
        errors[issue.path.join('.')] ??= issue.message
      }
      setFieldErrors(errors)
      return
    }
    setFieldErrors({})
    mutation.mutate(result.data)
  }

  return (
    <div className="space-y-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>曜日</TableHead>
            <TableHead>営業</TableHead>
            <TableHead>開店</TableHead>
            <TableHead>閉店</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {days.map((day, index) => {
            const label = DAY_OF_WEEK_LABELS[day.dayOfWeek]
            const rowError = fieldErrors[`${index}.startedAt`] ?? fieldErrors[`${index}.endedAt`]
            return (
              <TableRow key={day.dayOfWeek} className={day.isOpen ? undefined : 'text-muted-foreground'}>
                <TableCell className="font-medium">{label}曜日</TableCell>
                <TableCell>
                  <label className="flex items-center gap-2">
                    <Switch checked={day.isOpen} onCheckedChange={(checked) => toggleOpen(day, checked)} />
                    {day.isOpen ? '営業日' : '定休日'}
                  </label>
                </TableCell>
                <TableCell>
                  <TimeSelect
                    label={`${label}曜日の開店時刻`}
                    value={day.startedAt}
                    disabled={!day.isOpen}
                    invalid={Boolean(fieldErrors[`${index}.startedAt`])}
                    onChange={(startedAt) => updateDay(day.dayOfWeek, { startedAt })}
                  />
                </TableCell>
                <TableCell>
                  <TimeSelect
                    label={`${label}曜日の閉店時刻`}
                    value={day.endedAt}
                    disabled={!day.isOpen}
                    invalid={Boolean(fieldErrors[`${index}.endedAt`])}
                    onChange={(endedAt) => updateDay(day.dayOfWeek, { endedAt })}
                  />
                  {rowError && <p className="mt-1 text-sm text-destructive">{rowError}</p>}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      {mutation.error && (
        <p role="alert" className="text-sm text-destructive">
          {mutation.error.message}
        </p>
      )}

      <div className="flex items-center justify-end gap-3">
        {mutation.isSuccess && (
          <p role="status" className="text-sm text-muted-foreground">
            保存しました
          </p>
        )}
        <Button onClick={handleSave} disabled={mutation.isPending}>
          {mutation.isPending ? '保存しています…' : '営業時間を保存'}
        </Button>
      </div>
    </div>
  )
}

function TimeSelect({
  label,
  value,
  disabled,
  invalid,
  onChange,
}: {
  label: string
  value: string | null
  disabled: boolean
  invalid: boolean
  onChange: (value: string) => void
}) {
  return (
    <Select
      items={TIME_ITEMS}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) onChange(next)
      }}
    >
      <SelectTrigger aria-label={label} aria-invalid={invalid || undefined} className="w-24">
        <SelectValue placeholder="--:--" />
      </SelectTrigger>
      <SelectContent>
        {TIME_OPTIONS.map((time) => (
          <SelectItem key={time} value={time}>
            {time}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// ---------------- 臨時休業日 ----------------

function ClosuresCard() {
  const { data: closures, isPending, error } = useQuery({ queryKey: CLOSURES_QUERY_KEY, queryFn: fetchClosures })

  return (
    <Card>
      <CardHeader>
        <CardTitle>臨時休業日</CardTitle>
        <CardDescription>年末年始など、定休日以外のお休みです。今日以降の日付が表示されます。</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ClosureAddForm />

        {closures === undefined ? (
          isPending ? (
            <p className="text-muted-foreground">読み込んでいます…</p>
          ) : (
            <p role="alert" className="text-destructive">
              {error?.message}
            </p>
          )
        ) : (
          <>
            {error && (
              <p role="alert" className="text-destructive">
                最新の状態を読み込めませんでした。時間をおいてもう一度お試しください。
              </p>
            )}
            {closures.length === 0 ? (
              <p className="text-muted-foreground">臨時休業日はありません。</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {closures.map((closure) => (
                  <li key={closure.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span>{formatDate(closure.date)}</span>
                    <DeleteClosureButton closure={closure} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

function DeleteClosureButton({ closure }: { closure: Closure }) {
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await api.admin.closures[':id'].$delete({ param: { id: String(closure.id) } })
      // 成功は 204（返す内容がない）なので、res.json() は呼ばない
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, '削除できませんでした。時間をおいてもう一度お試しください'))
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CLOSURES_QUERY_KEY })
    },
  })

  return (
    <div className="text-right">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => mutation.mutate()}
        disabled={mutation.isPending}
        aria-label={`${formatDate(closure.date)}の臨時休業を削除`}
      >
        削除
      </Button>
      {mutation.error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {mutation.error.message}
        </p>
      )}
    </div>
  )
}

// 臨時休業日の追加フォーム。成功したら入力欄を空にして、一覧を読み込み直す
function ClosureAddForm() {
  const [date, setDate] = useState('')
  const [dateError, setDateError] = useState<string>()
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: async (date: string) => {
      const res = await api.admin.closures.$post({ json: { date } })
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, '追加できませんでした。時間をおいてもう一度お試しください'))
      }
      return res.json()
    },
    onSuccess: async () => {
      setDate('')
      await queryClient.invalidateQueries({ queryKey: CLOSURES_QUERY_KEY })
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = closureInputSchema.safeParse({ date })
    if (!result.success) {
      setDateError(result.error.issues[0]?.message)
      return
    }
    setDateError(undefined)
    mutation.mutate(result.data.date)
  }

  return (
    <>
      <form className="flex items-end justify-between gap-2" onSubmit={handleSubmit} noValidate>
        <FormField
          name="date"
          label="日付"
          type="date"
          min={todayInTokyo()}
          value={date}
          onChange={(event) => {
            setDate(event.target.value)
            mutation.reset()
          }}
          error={dateError}
        />
        <div className="flex items-center gap-3">
          {mutation.isSuccess && (
            <p role="status" className="text-sm text-muted-foreground">
              追加しました
            </p>
          )}
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? '追加しています…' : '追加'}
          </Button>
        </div>
      </form>

      {mutation.error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {mutation.error.message}
        </p>
      )}
    </>
  )
}
