import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/services/apiClient'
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
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib'

/**
 * Registration page rebuilt to the Figma frame `4:233 — 3D RUBY — Đăng ký`:
 * brand poster on the left and a single-column form on the right.
 *
 * The form fields and the payload sent to `register()` are byte-identical to
 * the previous implementation (fullname / email / phone / password — C4).
 * The design's first-name / last-name split and its consent checkbox are
 * adapted as follows: one "Họ và tên" field (the API takes a single fullname)
 * and a required consent checkbox that gates submission client-side only.
 */

const registerSchema = z
  .object({
    fullname: z.string().min(2, 'Họ tên phải có ít nhất 2 ký tự'),
    email: z.string().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
    phone: z
      .string()
      .optional()
      .refine((v) => !v || /^(\+84|0)\d{9,10}$/.test(v), 'Số điện thoại không hợp lệ'),
    password: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự'),
    confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu'),
    acceptTerms: z.boolean().refine((v) => v, 'Vui lòng đồng ý với điều khoản để tiếp tục'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  })

type RegisterValues = z.infer<typeof registerSchema>

/**
 * Page-scoped server-error latch (page-local; AuthContext C5 + guards untouched).
 * GuestOnlyRoute unmounts this page mid-submit (AUTH_START loader) before the
 * register promise settles — the latch hands the server's rejection message
 * (e.g. duplicate email) across the remount; stale entries expire after 5 s.
 */
const ERROR_LATCH_MS = 5000
let pendingError: { message: string; at: number } | null = null
const readPendingError = () => (pendingError && Date.now() - pendingError.at < ERROR_LATCH_MS ? pendingError.message : '')
/** Identity fields survive the same remount so a failed attempt can be retried (passwords never latched). */
let retryIdentity: { fullname: string; email: string; phone: string; at: number } | null = null
const readRetryIdentity = () =>
  retryIdentity && Date.now() - retryIdentity.at < ERROR_LATCH_MS ? retryIdentity : null

const fieldClass =
  'h-11 rounded border-[#E5E7EB] bg-white px-3.5 text-sm text-[#111827] shadow-none placeholder:text-gray-400 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/30'

function PasswordToggle({
  pressed,
  onToggle,
  ariaLabel,
}: {
  pressed: boolean
  onToggle: () => void
  ariaLabel: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={ariaLabel}
      aria-pressed={pressed}
      className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-gray-400 transition-colors hover:text-gray-600 focus-visible:ring-ring/70 rounded-md focus-visible:ring-2 focus-visible:outline-none"
    >
      {pressed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
  )
}

export default function RegisterPage() {
  useDocumentTitle('Đăng ký')
  const { register } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState(readPendingError)
  const [submitting, setSubmitting] = useState(false)

  const retry = readRetryIdentity()
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullname: retry?.fullname ?? '',
      email: retry?.email ?? '',
      phone: retry?.phone ?? '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  })

  const onSubmit = async (values: RegisterValues) => {
    pendingError = null
    retryIdentity = { fullname: values.fullname, email: values.email, phone: values.phone ?? '', at: Date.now() }
    setError('')
    setSubmitting(true)
    try {
      // C4: register payload byte-identical to the pre-T2 page.
      await register({
        fullname: values.fullname,
        email: values.email,
        phone: values.phone || undefined,
        password: values.password,
      })
      retryIdentity = null
      // No post-success navigate: GuestOnlyRoute owns the redirect (single owner, T1) —
      // it bounces authed users to location.state.from ?? "/" (register while authed → bounce).
    } catch (err) {
      pendingError = { message: getErrorMessage(err), at: Date.now() }
      setError(pendingError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[606px_minmax(0,1fr)] lg:gap-12">
        {/* Brand poster (asset cropped from the Figma frame) */}
        <div className="hidden lg:block">
          <img
            src="/assets/auth/auth-poster.png"
            alt="3D RUBY — Chào mừng bạn đến với 3D RUBY"
            className="h-full max-h-[818px] w-full rounded-lg object-cover"
            loading="eager"
          />
        </div>

        <div className="flex flex-col justify-center lg:pl-10 xl:pl-16">
          <div className="w-full max-w-[460px]">
            <p className="text-[11px] font-bold tracking-[0.12em] text-primary uppercase">
              Gia nhập thế giới mô hình
            </p>
            <h1 className="mt-2 text-[30px] leading-tight font-extrabold tracking-tight text-[#111827] lg:text-[34px]">
              Tạo tài khoản
            </h1>
            <p className="mt-2 text-[15px] text-gray-500">
              Vài thông tin nhỏ. Sáng tạo không giới hạn.
            </p>

            {error && (
              <Alert variant="destructive" className="mt-6">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="mt-7 space-y-4" noValidate>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="fullname"
                    render={({ field }) => (
                      <FormItem className="space-y-1.5">
                        <FormLabel className="text-[13px] font-semibold text-[#111827]">
                          Họ và tên
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Nguyễn Văn A"
                            autoComplete="name"
                            autoFocus
                            className={fieldClass}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem className="space-y-1.5">
                        <FormLabel className="text-[13px] font-semibold text-[#111827]">
                          Số điện thoại{' '}
                          <span className="font-normal text-gray-400">(không bắt buộc)</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="0912 345 678"
                            autoComplete="tel"
                            className={fieldClass}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-semibold text-[#111827]">
                        Địa chỉ email
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="you@example.com"
                          autoComplete="email"
                          className={fieldClass}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-semibold text-[#111827]">
                        Mật khẩu
                      </FormLabel>
                      <div className="relative">
                        <FormControl>
                          <Input
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Tạo mật khẩu"
                            autoComplete="new-password"
                            className={cn(fieldClass, 'pr-11')}
                            {...field}
                          />
                        </FormControl>
                        <PasswordToggle
                          pressed={showPassword}
                          onToggle={() => setShowPassword((v) => !v)}
                          ariaLabel="Hiện hoặc ẩn mật khẩu"
                        />
                      </div>
                      <p className="text-[11px] text-gray-500">Ít nhất 6 ký tự.</p>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-semibold text-[#111827]">
                        Xác nhận mật khẩu
                      </FormLabel>
                      <div className="relative">
                        <FormControl>
                          <Input
                            type={showConfirm ? 'text' : 'password'}
                            placeholder="Nhập lại mật khẩu"
                            autoComplete="new-password"
                            className={cn(fieldClass, 'pr-11')}
                            {...field}
                          />
                        </FormControl>
                        <PasswordToggle
                          pressed={showConfirm}
                          onToggle={() => setShowConfirm((v) => !v)}
                          ariaLabel="Hiện hoặc ẩn mật khẩu"
                        />
                      </div>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="acceptTerms"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5 pt-1">
                      <div className="flex items-start gap-2.5">
                        <FormControl>
                          <input
                            type="checkbox"
                            checked={field.value}
                            onChange={(e) => field.onChange(e.target.checked)}
                            onBlur={field.onBlur}
                            name={field.name}
                            ref={field.ref}
                            className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-[#D1D5DB] accent-[#DC2626]"
                          />
                        </FormControl>
                        <FormLabel className="text-[12px] leading-relaxed font-normal text-gray-500">
                          Tôi đồng ý với{' '}
                          <Link to="/dieu-khoan-dich-vu" className="font-semibold text-[#111827] hover:text-primary">
                            Điều khoản dịch vụ
                          </Link>{' '}
                          và{' '}
                          <Link to="/chinh-sach-rieng-tu" className="font-semibold text-[#111827] hover:text-primary">
                            Chính sách riêng tư
                          </Link>.
                        </FormLabel>
                      </div>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  )}
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded bg-primary text-[15px] font-bold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      Đang đăng ký...
                    </>
                  ) : (
                    <>
                      Tạo tài khoản
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </button>
              </form>
            </Form>

            <p className="mt-6 text-center text-[13px] text-gray-500">
              Bạn đã có tài khoản?{' '}
              <Link to="/dang-nhap" className="font-semibold text-primary hover:underline">
                Đăng nhập
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
