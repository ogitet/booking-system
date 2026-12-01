import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { telSchema } from '@booking/api/schemas/customer'
import { api } from '@/lib/api'
import { authClient } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// 入力のルール。電話番号は API と同じルール（telSchema）を使う
const signUpSchema = z.object({
  name: z.string().trim().min(1, 'お名前を入力してください'),
  email: z.email('メールアドレスの形式が正しくありません'),
  password: z.string().min(8, 'パスワードは8文字以上にしてください'),
  tel: telSchema,
})
type SignUpInput = z.output<typeof signUpSchema>
type FieldName = keyof SignUpInput
type FieldErrors = Partial<Record<FieldName, string>>

// Better Auth のエラーコードを、お客様向けのメッセージに置き換える
function toMessage(code: string | undefined) {
  if (code?.startsWith('USER_ALREADY_EXISTS')) return 'このメールアドレスはすでに登録されています'
  return '会員登録に失敗しました。時間をおいてもう一度お試しください'
}

// 会員登録の2段階（docs/db-design.md の「会員登録のときの customers の作成」を参照）
async function signUp({ name, email, password, tel }: SignUpInput) {
  // 1. Better Auth でアカウントを作る（成功するとログイン済みになる）
  const { error } = await authClient.signUp.email({ name, email, password })
  if (error) throw new Error(toMessage(error.code))

  // 2. ログイン済みの状態で、電話番号を登録する。
  //    失敗しても会員登録そのものは完了している。予約確認の画面で電話番号を入力してもらって回復する
  const res = await api.me.customer.$post({ json: { tel } })
  // 409（すでに登録済み）も成功として扱う
  return { telSaved: res.ok || res.status === 409 }
}

export function SignUpPage() {
  const navigate = useNavigate()
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

  const mutation = useMutation({
    mutationFn: signUp,
    onSuccess: () => navigate('/'),
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = Object.fromEntries(new FormData(event.currentTarget))

    // 送信する前に、画面でもチェックする（API でも同じチェックをしている）
    const result = signUpSchema.safeParse(formData)
    if (!result.success) {
      const errors: FieldErrors = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] as FieldName
        errors[field] ??= issue.message
      }
      setFieldErrors(errors)
      return
    }
    setFieldErrors({})
    mutation.mutate(result.data)
  }

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>会員登録</CardTitle>
        <CardDescription>ご予約には会員登録が必要です。</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Field name="name" label="お名前" autoComplete="name" error={fieldErrors.name} />
          <Field name="email" label="メールアドレス" type="email" autoComplete="email" error={fieldErrors.email} />
          <Field
            name="password"
            label="パスワード（8文字以上）"
            type="password"
            autoComplete="new-password"
            error={fieldErrors.password}
          />
          <Field
            name="tel"
            label="電話番号"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="090-1234-5678"
            error={fieldErrors.tel}
          />

          {mutation.error && (
            <p role="alert" className="text-sm text-destructive">
              {mutation.error.message}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? '登録しています…' : '登録する'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

type FieldProps = React.ComponentProps<typeof Input> & {
  name: FieldName
  label: string
  error?: string
}

// ラベル・入力欄・エラーメッセージの組み合わせ
function Field({ name, label, error, ...inputProps }: FieldProps) {
  const errorId = `${name}-error`
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
