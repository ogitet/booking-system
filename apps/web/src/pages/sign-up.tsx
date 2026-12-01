import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { telSchema } from '@booking/api/schemas/customer'
import { api } from '@/lib/api'
import { authClient } from '@/lib/auth-client'
import { getSafeRedirect } from '@/lib/redirect'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

// 入力のルール。電話番号は API と同じルール（telSchema）を使う
const signUpSchema = z.object({
  name: z.string().trim().min(1, 'お名前を入力してください'),
  email: z.email('メールアドレスの形式が正しくありません'),
  password: z.string().min(8, 'パスワードは8文字以上にしてください'),
  tel: telSchema,
})
type SignUpInput = z.output<typeof signUpSchema>
type FieldErrors = Partial<Record<keyof SignUpInput, string>>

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
  const [searchParams] = useSearchParams()
  const redirect = getSafeRedirect(searchParams)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const { refetch: refetchSession } = authClient.useSession()

  const mutation = useMutation({
    mutationFn: signUp,
    onSuccess: async () => {
      // セッションの取り直しが終わるのを待ってから移る（login.tsx と同じ理由）
      await refetchSession()
      // 会員登録した人は必ずお客様なので、元の画面に戻る
      navigate(redirect)
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = Object.fromEntries(new FormData(event.currentTarget))

    // 送信する前に、画面でもチェックする（API でも同じチェックをしている）
    const result = signUpSchema.safeParse(formData)
    if (!result.success) {
      const errors: FieldErrors = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof SignUpInput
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
          <FormField name="name" label="お名前" autoComplete="name" error={fieldErrors.name} />
          <FormField name="email" label="メールアドレス" type="email" autoComplete="email" error={fieldErrors.email} />
          <FormField
            name="password"
            label="パスワード（8文字以上）"
            type="password"
            autoComplete="new-password"
            error={fieldErrors.password}
          />
          <FormField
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
      <CardFooter className="justify-center text-sm">
        すでに会員の方は
        {/* 戻る先（redirect）を引き継いでログインの画面へ */}
        <Link to={`/login?${searchParams}`} className="ml-1 underline underline-offset-4">
          ログイン
        </Link>
      </CardFooter>
    </Card>
  )
}
