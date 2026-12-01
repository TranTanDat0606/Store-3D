import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  ArrowRight,
  BadgeCheck,
  Ban,
  Box,
  CheckCircle2,
  Clock,
  CreditCard,
  Gift,
  LifeBuoy,
  Lock,
  Mail,
  MapPin,
  Package,
  Phone,
  Truck,
} from 'lucide-react'
import { contactApi } from '@/services'
import type { ContactCategory } from '@/types'
import { getErrorMessage } from '@/services/apiClient'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { toast } from 'sonner'
import { usePublicSettings } from '@/hooks/usePublicSettings'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

/**
 * Trang Liên hệ — form hỗ trợ là phần tử chính (đầu trang, cột rộng, viền
 * nhấn màu thương hiệu); FAQ + các nhóm hỗ trợ xếp sau để không cạnh tranh
 * sự chú ý.
 *
 * Client validation mirrors server `contactSchema`
 * (server/src/validators/contact.ts):
 * - fullname: trim, min 2, max 100
 * - email: email(), max 100
 * - phone:   optional; when present /^[0-9+\-\s]{8,15}$/
 * - category: required enum (order_support, product, payment, account,
 *   voucher, mini_game, feedback, complaint, other)
 * - orderCode: optional, max 50
 * - subject: trim, min 3, max 200
 * - message: trim, min 10, max 2000
 *
 * Payload `POST /api/contact` is validated server-side; `optionalAuth` on the
 * route lets a logged-in user's request be linked to their account. The form
 * intentionally has no file attachment — the uploader/validation/attachment
 * payload were removed with this redesign (the standalone attachment
 * infrastructure used elsewhere is untouched).
 *
 * Settings-driven (contract §5 — hide-on-absent, ZERO placeholder): address /
 * hotline / email / supportHours / socialLinks.{facebook,zalo,instagram}.
 */

const hasText = (value?: string): value is string =>
  typeof value === 'string' && value.trim().length > 0

const SOCIALS = [
  { key: 'facebook', label: 'Facebook', short: 'FB' },
  { key: 'zalo', label: 'Zalo', short: 'ZL' },
  { key: 'instagram', label: 'Instagram', short: 'IG' },
] as const

/**
 * FAQ — mọi câu trả lời suy ra từ hành vi THẬT của app (không promise policy):
 * - mini game: hoàn tất đơn → 1 lượt chơi, voucher nằm trong mục Mã giảm giá
 * - theo dõi đơn: route `/tai-khoan/don-hang` + hành trình trạng thái
 * - thanh toán: đúng 2 method server hỗ trợ (COD / VietQR)
 * - phí giao hàng: server tính khi đặt, hiển thị ở bước thanh toán
 * - hủy đơn: chỉ khả dụng khi đơn còn "Chờ xác nhận"
 * - tài khoản: các route hồ sơ / đổi mật khẩu hiện có
 */
const FAQ_ITEMS = [
  {
    icon: Gift,
    question: 'Voucher từ mini game được lưu ở đâu?',
    answer:
      'Hoàn tất một đơn hàng để nhận lượt chơi. Voucher do hệ thống trao sẽ xuất hiện trong Tài khoản → Mã giảm giá, kèm giá trị và hạn sử dụng cụ thể.',
  },
  {
    icon: Package,
    question: 'Tôi theo dõi đơn hàng ở đâu?',
    answer:
      'Đăng nhập, mở mục Tài khoản → Đơn hàng của tôi. Mỗi đơn hiển thị mã đơn, trạng thái và hành trình từ lúc đặt đến khi giao hoàn tất.',
  },
  {
    icon: CreditCard,
    question: 'Cửa hàng hỗ trợ những phương thức thanh toán nào?',
    answer:
      'Hiện có hai lựa chọn: thanh toán khi nhận hàng (COD) và chuyển khoản ngân hàng qua VietQR. Phương thức khả dụng được hiển thị ở bước thanh toán.',
  },
  {
    icon: Truck,
    question: 'Phí giao hàng được tính như thế nào?',
    answer:
      'Phí giao hàng do hệ thống tính khi bạn đặt đơn và hiển thị rõ trong phần tóm tắt đơn hàng ở bước thanh toán. Nếu phí bằng 0, đơn của bạn được miễn phí vận chuyển.',
  },
  {
    icon: Ban,
    question: 'Tôi có thể hủy đơn hàng không?',
    answer:
      'Bạn có thể hủy khi đơn còn ở trạng thái “Chờ xác nhận”, tại trang chi tiết đơn hàng trong mục Tài khoản. Khi đơn đã được xác nhận hoặc đang giao, vui lòng liên hệ hỗ trợ.',
  },
  {
    icon: Lock,
    question: 'Làm sao cập nhật hồ sơ hoặc đổi mật khẩu?',
    answer:
      'Vào Tài khoản → Hồ sơ cá nhân để cập nhật thông tin và địa chỉ, hoặc Đổi mật khẩu & Bảo mật để thay mật khẩu đăng nhập.',
  },
]

/**
 * Support categories — mirrors `ContactCategory` on the server
 * (server/src/models/ContactRequest.ts). The value is what persists; the label
 * is display-only.
 */
const CATEGORY_OPTIONS: { value: ContactCategory; label: string }[] = [
  { value: 'order_support', label: 'Hỗ trợ đơn hàng' },
  { value: 'product', label: 'Sản phẩm' },
  { value: 'payment', label: 'Thanh toán' },
  { value: 'account', label: 'Tài khoản' },
  { value: 'voucher', label: 'Voucher' },
  { value: 'mini_game', label: 'Mini Game' },
  { value: 'feedback', label: 'Góp ý' },
  { value: 'complaint', label: 'Khiếu nại' },
  { value: 'other', label: 'Khác' },
]

const contactSchema = z.object({
  // Mirror server/src/validators/contact.ts — trim().min(2).max(100)
  fullname: z.string().trim().min(2, 'Vui lòng nhập họ và tên').max(100, 'Họ tên tối đa 100 ký tự'),
  // Mirror server — .email().max(100)
  email: z.string().email('Email không hợp lệ').max(100, 'Email tối đa 100 ký tự'),
  // Optional on the server: empty is allowed, otherwise the number regex applies.
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,15}$/, 'Số điện thoại không hợp lệ')
    .or(z.literal('')),
  // Required selection — the server rejects an unknown category.
  category: z.enum(
    [
      'order_support',
      'product',
      'payment',
      'account',
      'voucher',
      'mini_game',
      'feedback',
      'complaint',
      'other',
    ],
    { error: 'Vui lòng chọn danh mục hỗ trợ' },
  ),
  orderCode: z.string().trim().max(50, 'Mã đơn hàng tối đa 50 ký tự').optional(),
  subject: z
    .string()
    .trim()
    .min(3, 'Chủ đề tối thiểu 3 ký tự')
    .max(200, 'Chủ đề tối đa 200 ký tự'),
  message: z
    .string()
    .trim()
    .min(10, 'Nội dung tối thiểu 10 ký tự')
    .max(2000, 'Nội dung tối đa 2000 ký tự'),
})

type ContactValues = z.infer<typeof contactSchema>

const EMPTY_VALUES: ContactValues = {
  fullname: '',
  email: '',
  phone: '',
  category: 'order_support',
  orderCode: '',
  subject: '',
  message: '',
}

export default function ContactPage() {
  useDocumentTitle('Liên hệ')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const { settings } = usePublicSettings()

  // Hide-on-absent: mọi hàng chỉ render khi key settings có giá trị (§5).
  const address = hasText(settings.address) ? settings.address.trim() : undefined
  const hotline = hasText(settings.hotline) ? settings.hotline.trim() : undefined
  const supportHours = hasText(settings.supportHours) ? settings.supportHours.trim() : undefined
  const email = hasText(settings.email) ? settings.email.trim() : undefined
  const socials = SOCIALS.filter((s) => hasText(settings.socialLinks?.[s.key])).map((s) => ({
    ...s,
    href: settings.socialLinks![s.key]!.trim(),
  }))

  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: EMPTY_VALUES,
  })

  const { user } = useAuth()
  // Prefill once when the authenticated profile becomes available, without
  // overwriting anything the visitor already typed.
  useEffect(() => {
    if (!user) return
    const current = form.getValues()
    if (current.fullname || current.email || current.phone) return
    form.setValue('fullname', user.fullname ?? '', { shouldValidate: false })
    form.setValue('email', user.email ?? '', { shouldValidate: false })
    form.setValue('phone', user.phone ?? '', { shouldValidate: false })
  }, [user, form])

  const onSubmit = async (values: ContactValues) => {
    setSubmitting(true)
    try {
      await contactApi.submit({
        fullname: values.fullname,
        email: values.email,
        phone: values.phone || undefined,
        category: values.category,
        orderCode: values.orderCode?.trim() || undefined,
        subject: values.subject,
        message: values.message,
      })
      setSent(true)
      form.reset(EMPTY_VALUES)
      toast.success('Gửi liên hệ thành công', { description: '3D RUBY sẽ phản hồi bạn trong thời gian sớm nhất.' })
      setTimeout(() => setSent(false), 6000)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const hasSideColumn = Boolean(supportHours || hotline || email || socials.length > 0)

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      {/* Breadcrumb + title */}
      <nav
        aria-label="Đường dẫn trang"
        className="flex flex-wrap items-center gap-2 text-[13px] leading-5"
      >
        <Link to="/" className="text-[#6B7280] transition-colors hover:text-primary">
          Trang chủ
        </Link>
        <span className="text-[#D1D5DB]">/</span>
        <span className="text-[#111827]">Trợ giúp &amp; Liên hệ</span>
      </nav>
      <h1 className="mt-3 text-[28px] leading-9 font-bold text-[#111827] sm:text-[34px] sm:leading-[42px]">
        Chúng tôi có thể giúp gì cho bạn?
      </h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-6 text-[#6B7280]">
        Gửi yêu cầu hỗ trợ ở biểu mẫu bên dưới — đội ngũ 3D RUBY phản hồi qua email
        trong thời gian sớm nhất.
      </p>

      {/* ============ PRIMARY: SUPPORT FORM (left, visually dominant) ============ */}
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)] lg:gap-8">
        <section
          aria-labelledby="support-form-title"
          className="min-w-0 overflow-hidden rounded-2xl border border-primary/25 bg-white shadow-[0_16px_48px_rgba(200,16,46,0.08)]"
        >
          <div className="flex items-start gap-3 border-b border-primary/15 bg-primary/[0.04] px-5 py-4 sm:px-6">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <LifeBuoy className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2
                id="support-form-title"
                className="text-[18px] leading-6 font-bold text-[#111827] sm:text-[20px]"
              >
                Gửi yêu cầu hỗ trợ
              </h2>
              <p className="mt-0.5 text-[12.5px] leading-5 text-[#6B7280]">
                Điền thông tin để kỹ thuật viên phản hồi chi tiết giải pháp phù hợp.
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <Form {...form}>
              {/* noValidate: inline zod errors (mirror server) instead of native tooltips. */}
              <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="fullname"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                          Họ và tên <span className="text-primary">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Nguyễn Văn A"
                            className="h-10 rounded-lg border-[#E5E7EB]"
                            {...field}
                            disabled={submitting}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                          Email <span className="text-primary">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="name@example.com"
                            className="h-10 rounded-lg border-[#E5E7EB]"
                            {...field}
                            disabled={submitting}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                        Số điện thoại <span className="text-[#9CA3AF]">(tùy chọn)</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="tel"
                          placeholder="0912 345 678"
                          className="h-10 rounded-lg border-[#E5E7EB]"
                          {...field}
                          disabled={submitting}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                          Danh mục hỗ trợ <span className="text-primary">*</span>
                        </FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={submitting}
                        >
                          <FormControl>
                            <SelectTrigger className="h-10 w-full rounded-lg border-[#E5E7EB]">
                              <SelectValue placeholder="Chọn danh mục" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {CATEGORY_OPTIONS.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="orderCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                          Mã đơn hàng <span className="text-[#9CA3AF]">(tùy chọn)</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="VD: ORD-2026-0001"
                            className="h-10 rounded-lg border-[#E5E7EB]"
                            {...field}
                            disabled={submitting}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                        Chủ đề <span className="text-primary">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Tóm tắt ngắn gọn vấn đề bạn gặp"
                          className="h-10 rounded-lg border-[#E5E7EB]"
                          maxLength={200}
                          {...field}
                          disabled={submitting}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="message"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                        Nội dung yêu cầu <span className="text-primary">*</span>
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Mô tả chi tiết vấn đề bạn cần hỗ trợ để kỹ thuật viên xử lý nhanh hơn..."
                          rows={5}
                          maxLength={2000}
                          className="resize-none rounded-lg border-[#E5E7EB]"
                          {...field}
                          disabled={submitting}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <p className="text-[11px] leading-4 text-[#9CA3AF]">
                  Chỉ cung cấp thông tin cần thiết để xử lý yêu cầu. Không gửi số thẻ đầy đủ, mật khẩu
                  hoặc mã khóa.
                </p>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-primary hover:bg-primary/90 h-11 w-full rounded-lg text-[14px] font-semibold text-white"
                >
                  {submitting ? (
                    <span className="flex items-center gap-2">
                      <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Đang gửi...
                    </span>
                  ) : (
                    'Gửi yêu cầu'
                  )}
                </Button>

                {sent && (
                  <p
                    role="status"
                    className="flex items-center justify-center gap-2 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2.5 text-[13px] font-medium text-[#16A34A]"
                  >
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                    Cảm ơn bạn! 3D RUBY đã ghi nhận yêu cầu và sẽ liên hệ sớm.
                  </p>
                )}

                <p className="flex items-start justify-center gap-1.5 text-center text-[11px] leading-4 text-[#9CA3AF]">
                  <BadgeCheck className="text-primary mt-0.5 size-3.5 shrink-0" aria-hidden />
                  Thông tin của bạn được bảo mật và chỉ dùng để phản hồi yêu cầu hỗ trợ.
                </p>
              </form>
            </Form>

            <p className="mt-4 border-t border-[#F3F4F6] pt-3 text-[11px] leading-4 text-[#9CA3AF]">
              Bạn có thể tham khảo{' '}
              <Link
                to="/chinh-sach-rieng-tu"
                className="font-medium text-[#6B7280] transition-colors hover:text-primary"
              >
                Chính sách riêng tư
              </Link>{' '}
              để biết cách thông tin liên hệ được sử dụng.
            </p>
          </div>
        </section>

        {/* ============ SECONDARY: CONTACT INFO + SELF-SERVICE ============ */}
        <aside className="min-w-0 space-y-4" aria-label="Thông tin hỗ trợ">
          {/* Settings-driven contact block — hidden entirely when settings absent (§5). */}
          {hasSideColumn && (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
              <h2 className="text-[15px] leading-6 font-bold text-[#111827]">
                Thông tin liên hệ
              </h2>
              <div className="mt-3 space-y-3 text-[13px] leading-6">
                {supportHours && (
                  <div className="flex items-start gap-3">
                    <Clock className="mt-1 size-4 shrink-0 text-[#9CA3AF]" aria-hidden />
                    <div>
                      <p className="font-medium text-[#111827]">Giờ mở cửa đón khách</p>
                      <p className="text-[#6B7280]">{supportHours}</p>
                    </div>
                  </div>
                )}
                {hotline && (
                  <div className="flex items-start gap-3">
                    <Phone className="mt-1 size-4 shrink-0 text-[#9CA3AF]" aria-hidden />
                    <div>
                      <p className="font-medium text-[#111827]">Hotline hỗ trợ kỹ thuật</p>
                      <p className="text-primary font-semibold">{hotline}</p>
                    </div>
                  </div>
                )}
                {address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-1 size-4 shrink-0 text-[#9CA3AF]" aria-hidden />
                    <div>
                      <p className="font-medium text-[#111827]">Showroom</p>
                      <p className="break-words text-[#6B7280]">{address}</p>
                    </div>
                  </div>
                )}
                {email && (
                  <div className="flex items-start gap-3">
                    <Mail className="mt-1 size-4 shrink-0 text-[#9CA3AF]" aria-hidden />
                    <div>
                      <p className="font-medium text-[#111827]">Email dịch vụ khách hàng</p>
                      <p className="break-all text-[#6B7280]">{email}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Socials — URL only from settings.socialLinks (no fake links). */}
              {socials.length > 0 && (
                <div className="mt-3 border-t border-[#F3F4F6] pt-3">
                  <p className="mb-2 text-[12px] font-medium text-[#6B7280]">
                    Kênh cộng đồng &amp; mạng xã hội:
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {socials.map((social) => (
                      <a
                        key={social.key}
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={social.label}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-[12px] text-[#4B5563] transition-colors hover:border-primary hover:text-primary"
                      >
                        <span className="text-primary text-[10px] font-bold">{social.short}</span>
                        <span>{social.label}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Help-by-yourself card */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="text-[15px] leading-6 font-bold text-[#111827]">
              Hỗ trợ theo cách của bạn
            </h2>
            <div className="mt-3 divide-y divide-[#F3F4F6]">
              <Link
                to="/tai-khoan/don-hang"
                className="group flex items-center justify-between gap-3 py-3 text-[13px] text-[#4B5563] transition-colors hover:text-primary"
              >
                <span>
                  <span className="font-medium text-[#111827]">Đơn hàng của tôi</span>
                  <span className="mx-1.5 text-[#D1D5DB]">→</span>
                  Xem chi tiết đơn hàng
                </span>
                <ArrowRight className="size-3.5 shrink-0 text-[#9CA3AF] transition-colors group-hover:text-primary" />
              </Link>
              <Link
                to="/tai-khoan/ho-so"
                className="group flex items-center justify-between gap-3 py-3 text-[13px] text-[#4B5563] transition-colors hover:text-primary"
              >
                <span>
                  <span className="font-medium text-[#111827]">Tài khoản</span>
                  <span className="mx-1.5 text-[#D1D5DB]">→</span>
                  Cập nhật thông tin và địa chỉ
                </span>
                <ArrowRight className="size-3.5 shrink-0 text-[#9CA3AF] transition-colors group-hover:text-primary" />
              </Link>
            </div>
            <p className="mt-3 border-t border-[#F3F4F6] pt-3 text-[12px] leading-5 text-[#9CA3AF]">
              Cần thêm trợ giúp? Gửi yêu cầu ở biểu mẫu hỗ trợ để kỹ thuật viên phản hồi trực tiếp.
            </p>
          </div>
        </aside>
      </div>

      {/* ============ SECONDARY: QUICK TOPICS ============ */}
      <section className="mt-8" aria-labelledby="quick-topics-title">
        <h2 id="quick-topics-title" className="text-[15px] leading-6 font-bold text-[#111827]">
          Chủ đề thường gặp
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4">
            <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
              <Box className="size-4" aria-hidden />
            </span>
            <div>
              <h3 className="text-[13px] leading-5 font-semibold text-[#111827]">Đơn hàng</h3>
              <p className="mt-0.5 text-[12px] leading-5 text-[#6B7280]">Theo dõi và xử lý đơn</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4">
            <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
              <CreditCard className="size-4" aria-hidden />
            </span>
            <div>
              <h3 className="text-[13px] leading-5 font-semibold text-[#111827]">Thanh toán</h3>
              <p className="mt-0.5 text-[12px] leading-5 text-[#6B7280]">COD và chuyển khoản VietQR</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4">
            <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
              <Truck className="size-4" aria-hidden />
            </span>
            <div>
              <h3 className="text-[13px] leading-5 font-semibold text-[#111827]">Giao hàng</h3>
              <p className="mt-0.5 text-[12px] leading-5 text-[#6B7280]">Địa chỉ và trạng thái giao</p>
            </div>
          </div>
        </div>
      </section>

      {/* ============ SECONDARY: FAQ (below the form, quieter hierarchy) ============ */}
      <section className="mt-10" aria-labelledby="faq-title">
        <div className="max-w-2xl">
          <h2 id="faq-title" className="text-[18px] leading-7 font-bold text-[#111827] sm:text-[20px]">
            Câu hỏi thường gặp
          </h2>
          <p className="mt-1 text-[13px] leading-5 text-[#6B7280]">
            Một số câu trả lời nhanh trước khi bạn gửi yêu cầu.
          </p>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-x-8 md:grid-cols-2">
          {FAQ_ITEMS.map((item) => (
            <div key={item.question} className="border-t border-[#E5E7EB] py-4">
              <h3 className="flex items-start gap-2 text-[13.5px] leading-5 font-semibold text-[#111827]">
                <item.icon className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{item.question}</span>
              </h3>
              <p className="mt-1.5 pl-6 text-[12.5px] leading-5 text-[#6B7280]">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
