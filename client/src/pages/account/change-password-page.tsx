import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, KeyRound } from 'lucide-react'
import { authApi } from '@/services/authApi'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/services/apiClient'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { toast } from 'sonner'

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
    newPassword: z.string().min(6, 'Mật khẩu mới phải có ít nhất 6 ký tự'),
    confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  })

type PasswordValues = z.infer<typeof passwordSchema>

export default function ChangePasswordPage() {
  const { logout } = useAuth()
  const [showOld, setShowOld] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const onSubmit = async (values: PasswordValues) => {
    setError('')
    setSubmitting(true)
    try {
      await authApi.updatePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      })
      form.reset()
      toast.success('Đổi mật khẩu thành công')
    } catch (err) {
      setError(getErrorMessage(err))
      setSubmitting(false)
      return
    }
    setSubmitting(false)
    try {
      // Keep logout outside the password try/catch: a failed logout must never
      // be reported as a password-change error. The context shows its own toast
      // and the user simply stays signed in.
      await logout()
    } catch {
      // handled by AuthContext
    }
  }

  const passwordField = (
    name: keyof PasswordValues,
    label: string,
    placeholder: string,
    show: boolean,
    toggle: () => void,
    className?: string,
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel className="text-[13px] font-semibold text-[#111827]">{label}</FormLabel>
          <FormControl>
            <div className="relative">
              <Input
                type={show ? 'text' : 'password'}
                placeholder={placeholder}
                className="h-11 rounded-lg border-[#E5E7EB] bg-white pr-11 pl-4 text-[14px]"
                {...field}
              />
              <button
                type="button"
                onClick={toggle}
                className="absolute top-1/2 right-3.5 -translate-y-1/2 text-[#9CA3AF] transition-colors hover:text-[#111827]"
                aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                aria-pressed={show}
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </FormControl>
          <FormMessage className="text-[12px]" />
        </FormItem>
      )}
    />
  )

  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-7">
      <h2 className="text-[16px] leading-6 font-bold text-[#111827]">Đổi mật khẩu</h2>

      {error && (
        <Alert variant="destructive" className="mt-5">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-5">
          <div className="max-w-xl">
            {passwordField(
              'currentPassword',
              'Mật khẩu hiện tại',
              'Nhập mật khẩu hiện tại',
              showOld,
              () => setShowOld((v) => !v),
            )}
          </div>

          <div className="mt-5 grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-2">
            {passwordField(
              'newPassword',
              'Mật khẩu mới',
              'Nhập mật khẩu mới',
              showNew,
              () => setShowNew((v) => !v),
            )}
            {passwordField(
              'confirmPassword',
              'Xác nhận mật khẩu mới',
              'Nhập lại mật khẩu mới',
              showConfirm,
              () => setShowConfirm((v) => !v),
            )}
          </div>

          <p className="mt-4 text-[12px] leading-5 text-[#6B7280]">
            Sử dụng ít nhất 6 ký tự gồm chữ và số, không dùng lại mật khẩu cũ.
          </p>

          <Button
            type="submit"
            variant="outline"
            disabled={submitting}
            className="mt-6 h-11 rounded-lg border-[#E5E7EB] px-6 text-[14px] font-semibold text-[#111827] hover:border-primary hover:text-primary"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <span className="size-4 animate-spin rounded-full border-2 border-[#111827]/30 border-t-[#111827]" />
                Đang cập nhật...
              </span>
            ) : (
              <>
                <KeyRound className="size-4" />
                Cập nhật mật khẩu
              </>
            )}
          </Button>
        </form>
      </Form>
    </div>
  )
}
