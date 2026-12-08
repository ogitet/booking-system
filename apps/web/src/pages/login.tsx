import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { authClient } from '@/lib/auth-client'
import { getSafeRedirect } from '@/lib/redirect'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

const loginSchema = z.object({
  email: z.email('メールアドレスの形式が正しくありません'),
  password: z.string().min(1, 'パスワードを入力してください'),
})
type LoginInput = z.output<typeof loginSchema>
type FieldErrors = Partial<Record<keyof LoginInput, string>>

async function login({ email, password }: LoginInput) {
  const { data, error } = await authClient.signIn.email({ email, password })
  if (error) {
    // 「メールアドレスが登録されていない」とは言わない（登録されているかどうかを他人に知られないため）
    if (error.code === 'INVALID_EMAIL_OR_PASSWORD') {
      throw new Error('メールアドレスまたはパスワードが正しくありません')
    }
    // 退職したスタッフ（API の auth.ts でログインを止めている）。パスワードが正しいときだけ返ってくる
    if (error.code === 'STAFF_INACTIVE') {
      throw new Error('このアカウントは利用できません。お店の管理者にお問い合わせください')
    }
    throw new Error('ログインに失敗しました。時間をおいてもう一度お試しください')
  }
  return data.user
}

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const { refetch: refetchSession } = authClient.useSession()

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: async (user) => {
      // セッションの取り直しが終わるのを待ってから移る。
      // 待たずに移ると、移った先の画面（RequireStaff など）にはまだ「未ログイン」の古い状態が見えてしまう
      await refetchSession()
      // スタッフは管理画面へ。お客様は元の画面（なければトップ）へ
      navigate(user.role === 'staff' ? '/admin' : getSafeRedirect(searchParams))
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = Object.fromEntries(new FormData(event.currentTarget))

    const result = loginSchema.safeParse(formData)
    if (!result.success) {
      const errors: FieldErrors = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof LoginInput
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
        <CardTitle>ログイン</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField name="email" label="メールアドレス" type="email" autoComplete="email" error={fieldErrors.email} />
          <FormField
            name="password"
            label="パスワード"
            type="password"
            autoComplete="current-password"
            error={fieldErrors.password}
          />
          <div className="text-right text-sm">
            <Link to="/forgot-password" className="text-muted-foreground underline underline-offset-4">
              パスワードを忘れた方
            </Link>
          </div>

          {mutation.error && (
            <p role="alert" className="text-sm text-destructive">
              {mutation.error.message}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? 'ログインしています…' : 'ログイン'}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center text-sm">
        はじめての方は
        {/* 戻る先（redirect）を引き継いで会員登録の画面へ */}
        <Link to={`/sign-up?${searchParams}`} className="ml-1 underline underline-offset-4">
          会員登録
        </Link>
      </CardFooter>
    </Card>
  )
}
