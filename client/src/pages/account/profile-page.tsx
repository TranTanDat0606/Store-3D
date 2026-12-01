import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, Lock, Save } from 'lucide-react'
import { Link } from 'react-router-dom'
import { authApi } from '@/services/authApi'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/services/apiClient'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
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
import { resolveImageUrl } from '@/lib'
import { toast } from 'sonner'

/**
 * Plan 4 T7 — profile → `.stitch/designs/account-profile.html` (VN verbatim).
 *
 * SUPPORTED BY SERVER — fields kept (validators/auth.ts updateProfileSchema:20-26
 * accepts exactly fullname / email / phone / address / avatar):
 *   Họ và tên*, Địa chỉ email*, Số điện thoại, Địa chỉ (existing field).
 *   Payload byte-preserved: `authApi.updateProfile(values)` still sends
 *   { fullname, email, phone, address } — no key added/removed.
 *
 * Omitted from screen (no server support — logged):
 *   - "Ngày sinh" + "Giới tính": updateProfileSchema has no birthday/gender and the
 *     User model has no such fields (types/index.ts User).
 *   - Avatar upload block actions ("Đổi ảnh / Tải ảnh mới / Xóa"): the save payload
 *     has no avatar key today; adding it would change the preserved payload shape.
 *     The avatar (real, when present) or the initial is displayed instead.
 *   - "Địa chỉ mặc định" province/district/ward/notes card: decision #7 — no address
 *     book screen; server profile carries a single `address` string (kept above).
 *   - Email "Đã xác thực" chip: no email-verification system exists.
 *   - "45 ngày trước" password chip: no last-password-change timestamp in the API.
 *
 * "Đổi mật khẩu tài khoản" bottom card = link to the existing `/tai-khoan/mat-khau`
 * route (supported by authApi.updatePassword + change-password page).
 */

const profileSchema = z.object({
  fullname: z.string().min(2, 'Họ tên phải có ít nhất 2 ký tự'),
  email: z.string().email('Email không hợp lệ').max(100),
  phone: z
    .string()
    .optional()
    .refine((v) => !v || /^(\+84|0)\d{9,10}$/.test(v), 'Số điện thoại không hợp lệ'),
  address: z.string().optional(),
})

type ProfileValues = z.infer<typeof profileSchema>

export default function ProfilePage() {
  useDocumentTitle('Hồ sơ cá nhân')
  const { user, updateUser } = useAuth()
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullname: user?.fullname ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      address: user?.address ?? '',
    },
  })

  const onSubmit = async (values: ProfileValues) => {
    setError('')
    setSubmitting(true)
    try {
      const updated = await authApi.updateProfile(values)
      updateUser(updated)
      toast.success('Cập nhật hồ sơ thành công')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const initial = user?.fullname?.trim().charAt(0)?.toUpperCase() ?? '?'

  return (
    <div className="flex flex-col gap-6">
      {/* ================= PROFILE INFORMATION CARD ================= */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-7">
        <h2 className="text-[16px] leading-6 font-bold text-[#111827]">Thông tin cá nhân</h2>

        {/* Real avatar display (upload actions omitted, see file header) */}
        <div className="mt-5 flex items-center gap-4">
          <div className="relative size-16 shrink-0 overflow-hidden rounded-full border border-[#E5E7EB]">
            {user?.avatar ? (
              <img
                src={resolveImageUrl(user.avatar)}
                alt={user.fullname}
                className="size-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="bg-primary/10 text-primary flex size-full items-center justify-center text-xl font-bold">
                {initial}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[#111827]">Ảnh đại diện</p>
            <p className="mt-0.5 text-[12px] leading-5 text-[#6B7280]">
              Hồ sơ hiển thị theo ảnh đại diện của tài khoản.
            </p>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="mt-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* ================= FORM (payload byte-preserved) ================= */}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="fullname"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[13px] font-semibold text-[#111827]">
                      Họ và tên <span className="text-primary">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        className="h-11 rounded-lg border-[#E5E7EB] bg-white px-4 text-[14px]"
                        placeholder="Nguyễn Văn A"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[12px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[13px] font-semibold text-[#111827]">
                      Địa chỉ email <span className="text-primary">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        className="h-11 rounded-lg border-[#E5E7EB] bg-white px-4 text-[14px]"
                        placeholder="khach@3druby.vn"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[12px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    {/* Deviation (logged): screen marks phone required (*); the existing zod
                        schema keeps it optional (server accepts empty) → no asterisk shown. */}
                    <FormLabel className="text-[13px] font-semibold text-[#111827]">
                      Số điện thoại
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="tel"
                        className="h-11 rounded-lg border-[#E5E7EB] bg-white px-4 text-[14px]"
                        placeholder="0901 234 567"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[12px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[13px] font-semibold text-[#111827]">
                      Địa chỉ nhận hàng
                    </FormLabel>
                    <FormControl>
                      <Input
                        className="h-11 rounded-lg border-[#E5E7EB] bg-white px-4 text-[14px]"
                        placeholder="123 Nguyễn Trãi, Hà Nội"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[12px]" />
                  </FormItem>
                )}
              />
            </div>

            <p className="mt-4 text-[12px] leading-5 text-[#6B7280]">
              Email được dùng để đăng nhập và nhận thông tin đơn hàng.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                disabled={submitting}
                className="bg-primary text-primary-foreground hover:bg-primary/90 h-11 rounded-lg px-6 text-[14px] font-semibold"
              >
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <span className="border-primary-foreground/30 border-t-primary-foreground size-4 animate-spin rounded-full border-2" />
                    Đang lưu...
                  </span>
                ) : (
                  <>
                    <Save className="size-4" />
                    Lưu thông tin
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-lg border-[#E5E7EB] px-6 text-[14px] font-semibold"
                onClick={() => form.reset()}
                disabled={submitting}
              >
                Hủy bỏ
              </Button>
            </div>
          </form>
        </Form>
      </div>

      {/* ================= CHANGE PASSWORD LINK CARD ================= */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-7">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="bg-primary/10 text-primary mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg">
              <Lock className="size-5" />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-[#111827]">Đổi mật khẩu tài khoản</h3>
              <p className="mt-1 max-w-2xl text-[12px] leading-5 text-[#6B7280]">
                Bạn nên sử dụng mật khẩu mạnh gồm chữ hoa, chữ thường, số và ký tự đặc biệt để bảo vệ
                tài khoản cũng như bộ sưu tập mô hình 3D.
              </p>
            </div>
          </div>
          <Link
            to="/tai-khoan/mat-khau"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[#E5E7EB] px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary"
          >
            <span>Đổi mật khẩu</span>
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  )
}
