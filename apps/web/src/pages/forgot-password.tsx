import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { authClient } from '@/lib/auth-client'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

const emailSchema = z.email('メールアドレスの形式が正しくありません')

async function requestReset(email: string) {
  const { error } = await authClient.requestPasswordReset({
    email,
    // メールの URL を開いたあとに移る画面。トークンは ?token=... で渡される
    redirectTo: '/reset-password',
  })
  if (error) throw new Error('送信に失敗しました。時間をおいてもう一度お試しください')
}

export function ForgotPasswordPage() {
  const [emailError, setEmailError] = useState<string>()
  const mutation = useMutation({ mutationFn: requestReset })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = emailSchema.safeParse(new FormData(event.currentTarget).get('email'))
    if (!result.success) {
      setEmailError(result.error.issues[0]?.message)
      return
    }
    setEmailError(undefined)
    mutation.mutate(result.data)
  }

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>パスワードを忘れた方へ</CardTitle>
        <CardDescription>ご登録のメールアドレスに、パスワードを再設定するための URL をお送りします。</CardDescription>
      </CardHeader>
      <CardContent>
        {mutation.isSuccess ? (
          // メールアドレスが登録されているかどうかに関わらず、同じ表示にする（登録されているかを他人に知られないため）
          <p role="status" className="text-sm">
            ご登録のメールアドレスであれば、パスワードを再設定するためのメールをお送りしました。メールが届かない場合は、入力したメールアドレスをご確認ください。
          </p>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField name="email" label="メールアドレス" type="email" autoComplete="email" error={emailError} />
            {mutation.error && (
              <p role="alert" className="text-sm text-destructive">
                {mutation.error.message}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? '送信しています…' : '送信する'}
            </Button>
          </form>
        )}
      </CardContent>
      <CardFooter className="justify-center text-sm">
        <Link to="/login" className="underline underline-offset-4">
          ログインの画面に戻る
        </Link>
      </CardFooter>
    </Card>
  )
}
