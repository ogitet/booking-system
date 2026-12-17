import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { closureInputSchema, todayInTokyo } from '@booking/api/schemas/closure'
import { api, readErrorMessage } from '@/lib/api'
import { staffQueryKey } from '@/lib/staff-query-keys'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const dateFormatter = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'full', timeZone: 'UTC' })

function staffHolidaysQueryKey(staffId: string) {
  return [...staffQueryKey(staffId), 'holidays'] as const
}

async function fetchHolidays(id: string) {
  const res = await api.admin.staffs[':id'].holidays.$get({ param: { id } })
  if (res.status !== 200) {
    throw new Error(await readErrorMessage(res, 'スタッフの休みを読み込めませんでした'))
  }
  return res.json()
}

export function StaffHolidaysCard({ staffId }: { staffId: string }) {
  const { data: holidays, isPending, error } = useQuery({
    queryKey: staffHolidaysQueryKey(staffId),
    queryFn: () => fetchHolidays(staffId),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>スタッフの休み</CardTitle>
        <CardDescription>今日以降の休みを表示します。</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <AddHolidayForm staffId={staffId} />
        {holidays === undefined ? (
          isPending ? (
            <p className="text-muted-foreground">読み込んでいます…</p>
          ) : (
            <p role="alert" className="text-destructive">{error?.message}</p>
          )
        ) : (
          <>
            {error && <p role="alert" className="text-destructive">最新の休み一覧を読み込めませんでした。</p>}
            {holidays.length === 0 ? (
              <p className="text-muted-foreground">今日以降の休みは登録されていません。</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {holidays.map((holiday) => {
                  const label = dateFormatter.format(new Date(holiday.date))
                  return (
                    <li key={holiday.id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <time dateTime={holiday.date}>{label}</time>
                      <DeleteHolidayButton staffId={staffId} holidayId={holiday.id} dateLabel={label} />
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

function AddHolidayForm({ staffId }: { staffId: string }) {
  const queryClient = useQueryClient()
  const [date, setDate] = useState('')
  const [dateError, setDateError] = useState<string>()
  const mutation = useMutation({
    mutationFn: async (date: string) => {
      const res = await api.admin.staffs[':id'].holidays.$post({ param: { id: staffId }, json: { date } })
      if (res.status !== 201) {
        throw new Error(await readErrorMessage(res, 'スタッフの休みを追加できませんでした'))
      }
    },
    onSuccess: async () => {
      setDate('')
      await queryClient.invalidateQueries({ queryKey: staffHolidaysQueryKey(staffId), exact: true })
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return
    const result = closureInputSchema.safeParse({ date })
    if (!result.success) {
      mutation.reset()
      setDateError(result.error.issues[0]?.message)
      return
    }
    setDateError(undefined)
    mutation.mutate(result.data.date)
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-2">
      <div className="flex flex-wrap items-start gap-2">
        <FormField
          name="holiday-date"
          label="休みの日付"
          type="date"
          min={todayInTokyo()}
          value={date}
          error={dateError}
          disabled={mutation.isPending}
          onChange={(event) => {
            setDate(event.target.value)
            setDateError(undefined)
            mutation.reset()
          }}
        />
        <Button type="submit" className="mt-6" disabled={mutation.isPending}>
          {mutation.isPending ? '追加しています…' : '休みを追加'}
        </Button>
      </div>
      {mutation.isSuccess && <p role="status" className="text-muted-foreground">休みを追加しました。</p>}
      {mutation.error && <p role="alert" className="text-destructive">{mutation.error.message}</p>}
    </form>
  )
}

function DeleteHolidayButton({ staffId, holidayId, dateLabel }: { staffId: string; holidayId: number; dateLabel: string }) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: async () => {
      const res = await api.admin.staffs[':id'].holidays[':holidayId'].$delete({
        param: { id: staffId, holidayId: String(holidayId) },
      })
      if (res.status !== 204) {
        throw new Error(await readErrorMessage(res, 'スタッフの休みを削除できませんでした'))
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: staffHolidaysQueryKey(staffId), exact: true })
    },
  })

  return (
    <div className="text-right">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={`${dateLabel}の休みを削除`}
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        削除
      </Button>
      {mutation.error && <p role="alert" className="mt-1 text-xs text-destructive">{mutation.error.message}</p>}
    </div>
  )
}
