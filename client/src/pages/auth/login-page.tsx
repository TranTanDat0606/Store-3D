import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, Lock } from 'lucide-react'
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
import { AuthShell, AuthInputWrap, PasswordToggle, authInputClass } from '@/pages/auth/auth-shell'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

// Schema byte-preserved from the pre-T2 page (client validation only).
const loginSchema = z.object({
  email: z.string().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
})

type LoginValues = z.infer<typeof loginSchema>

/**
 * Page-scoped server-error latch (page-local; AuthContext C5 + guards untouched).
 * GuestOnlyRoute swaps <Outlet/> for its loader while AuthContext is mid-flight
 * (AUTH_START → isLoading), unmounting this page before the login promise
 * settles — component state alone would swallow the server's rejection
 * (pre-existing gap: wrong-password never rendered). The latch hands the
 * message across the remount; stale entries expire after 5 s.
 */
const ERROR_LATCH_MS = 5000
let pendingError: { message: string; at: number } | null = null
const readPendingError = () => (pendingError && Date.now() - pendingError.at < ERROR_LATCH_MS ? pendingError.message : '')
/** Email survives the same remount so a failed attempt can be retried (password never latched). */
let retryEmail: { value: string; at: number } | null = null
const readRetryEmail = () => (retryEmail && Date.now() - retryEmail.at < ERROR_LATCH_MS ? retryEmail.value : '')

export default function LoginPage() {
  useDocumentTitle('Đăng nhập')
  const { login } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(readPendingError)
  const [submitting, setSubmitting] = useState(false)

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: readRetryEmail(), password: '' },
  })

  const onSubmit = async (values: LoginValues) => {
    pendingError = null
    retryEmail = { value: values.email, at: Date.now() }
    setError('')
    setSubmitting(true)
    try {
      // C4: auth call byte-identical. Post-success redirect is owned by GuestOnlyRoute (reads location.state.from).
      await login(values)
      retryEmail = null
    } catch (err) {
      pendingError = { message: getErrorMessage(err), at: Date.now() }
      setError(pendingError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell active="login">
      {/* Heading — frame `4:153`: red kicker, big title, one-line subtitle. */}
      <p className="text-primary text-[12px] leading-4 font-semibold tracking-[0.12em] uppercase">
        Tài khoản của bạn
      </p>
      <h1 className="mt-3 text-[30px] leading-[38px] font-bold text-[#111827] sm:text-[34px] sm:leading-[42px] lg:text-[31px] lg:leading-[38px]">
        Chào mừng trở lại
      </h1>
      <p className="mt-3 text-[14px] leading-6 text-[#6B7280]">
        Đăng nhập để tiếp tục xây dựng thế giới của bạn.
      </p>

      {/* Server validation errors (existing getErrorMessage mapping — role="alert" from Alert) */}
      {error && (
        <Alert variant="destructive" className="mt-5">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel className="text-[13px] font-semibold text-[#111827]">Địa chỉ email</FormLabel>
                <AuthInputWrap>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      autoFocus
                      className={authInputClass}
                      {...field}
                    />
                  </FormControl>
                </AuthInputWrap>
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel className="text-[13px] font-semibold text-[#111827]">Mật khẩu</FormLabel>
                <AuthInputWrap>
                  <FormControl>
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Nhập mật khẩu"
                      autoComplete="current-password"
                      className={`${authInputClass} pr-11`}
                      {...field}
                    />
                  </FormControl>
                  <PasswordToggle
                    pressed={showPassword}
                    onToggle={() => setShowPassword((v) => !v)}
                    ariaLabel="Hiện hoặc ẩn mật khẩu"
                  />
                </AuthInputWrap>
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />

          <Button
            type="submit"
            disabled={submitting}
            className="bg-primary text-primary-foreground hover:bg-primary/90 mt-2 h-12 w-full rounded-lg text-[14px] font-semibold transition-colors"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <span className="border-primary-foreground/30 border-t-primary-foreground size-4 animate-spin rounded-full border-2" />
                Đang đăng nhập...
              </span>
            ) : (
              <>
                Đăng nhập
                <ArrowRight className="size-4" />
              </>
            )}
          </Button>
        </form>
      </Form>

      <p className="mt-6 text-center text-[13px] leading-5 text-[#6B7280]">
        Bạn chưa có tài khoản?{' '}
        <Link to="/dang-ky" className="text-primary font-semibold hover:underline">
          Đăng ký ngay
        </Link>
      </p>

      <div className="mt-8 border-t border-[#E5E7EB] pt-6 text-center text-[12px] leading-5 text-[#9CA3AF]">
        <span className="inline-flex items-center gap-2">
          <Lock className="size-3.5" />
          Tài khoản của bạn luôn được bảo mật.
        </span>
      </div>
    </AuthShell>
  )
}
