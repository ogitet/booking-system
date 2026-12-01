import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type FormFieldProps = React.ComponentProps<typeof Input> & {
  name: string
  label: string
  error?: string
}

// ラベル・入力欄・エラーメッセージの組み合わせ。
// エラーがあるときは aria-invalid と aria-describedby で、スクリーンリーダーにもエラーを伝える
export function FormField({ name, label, error, ...inputProps }: FormFieldProps) {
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
