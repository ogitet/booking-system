import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { authClient } from '@/lib/auth-client'
import { FormField } from '@/components/form-field'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

const resetSchema = z
  .object({
    password: z.string().min(8, 'パスワードは8文字以上にしてください'),
    confirmation: z.string(),
  })
  .refine((value) => value.password === value.confirmation, {
    message: 'パスワードが一致しません',
    path: ['confirmation'],
  })
type FieldErrors = Partial<Record<'password' | 'confirmation', string>>

async function resetPassword({ token, newPassword }: { token: string; newPassword: string }) {
  const { error } = await authClient.resetPassword({ token, newPassword })
  if (error) {
    throw new Error(
      error.code === 'INVALID_TOKEN'
        ? 'URL の有効期限が切れているか、すでに使われています。もう一度お手続きください'
        : 'パスワードの再設定に失敗しました。時間をおいてもう一度お試しください',
    )
  }
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  // メールの URL を開くと、API がトークンを確認してから ?token=...（無効なら ?error=INVALID_TOKEN）をつけてこの画面に移す
  const token = searchParams.get('token')
  const invited = searchParams.get('invited') === '1'
  const action = invited ? '設定' : '再設定'
  const title = `パスワードの${action}`
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const mutation = useMutation({ mutationFn: resetPassword })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = resetSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)))
    if (!result.success) {
      const errors: FieldErrors = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof FieldErrors
        errors[field] ??= issue.message
      }
      setFieldErrors(errors)
      return
    }
    setFieldErrors({})
    mutation.mutate({ token: token!, newPassword: result.data.password })
  }

  // トークンがない、または無効
  if (!token || searchParams.has('error')) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p role="alert" className="text-sm text-destructive">
            URL の有効期限が切れているか、すでに使われています。もう一度お手続きください。
          </p>
        </CardContent>
        <CardFooter className="justify-center">
          <Link to="/forgot-password" className={buttonVariants({ variant: 'outline' })}>
            再設定のメールをもう一度送る
          </Link>
        </CardFooter>
      </Card>
    )
  }

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {mutation.isSuccess ? (
          <div className="space-y-4">
            <p role="status" className="text-sm">
              パスワードを{action}しました。新しいパスワードでログインしてください。
            </p>
            <Link to="/login" className={buttonVariants({ className: 'w-full' })}>
              ログインの画面へ
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField
              name="password"
              label="新しいパスワード（8文字以上）"
              type="password"
              autoComplete="new-password"
              error={fieldErrors.password}
            />
            <FormField
              name="confirmation"
              label="新しいパスワード（確認）"
              type="password"
              autoComplete="new-password"
              error={fieldErrors.confirmation}
            />
            {mutation.error && (
              <p role="alert" className="text-sm text-destructive">
                {mutation.error.message}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {action}{mutation.isPending ? 'しています…' : 'する'}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
