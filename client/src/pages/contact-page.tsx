import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  AtSign,
  BadgeCheck,
  CheckCircle2,
  Clock,
  FileText,
  Headphones,
  Mail,
  MapPin,
  Phone,
  Send,
  Store,
  User,
} from 'lucide-react'
import { contactApi } from '@/services'
import { getErrorMessage } from '@/services/apiClient'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Breadcrumb } from '@/components/common/breadcrumb'
import { toast } from 'sonner'
import { usePublicSettings } from '@/hooks/usePublicSettings'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib'

/**
 * Trang Liên hệ — rebuild theo màn hình `.stitch/designs/contact.html`
 * (Plan 5 T3). Bản đồ mock, select chủ đề, dropzone file bị omit (decision #4)
 * — chi tiết JSDoc tại đúng vị trí render bên dưới.
 *
 * Client validation = MIRROR server `contactSchema`
 * (server/src/validators/contact.ts:3-8), không stricter/looser:
 * - fullname: trim, min 2, max 100
 * - email: email(), max 100          ← server có max(100); schema cũ client thiếu → thêm cho khớp
 * - phone:   /^[0-9+\-\s]{8,15}$/
 * - message: trim, min 1, max 2000
 * Chỉ 4 field này — y hệt contract `POST /api/contact`
 * (server/src/routes/contact.ts:9 validateRequest(contactSchema)).
 *
 * PRESERVED (P0, không đổi): POST payload `{fullname,email,phone,message}`
 * qua `contactApi.submit` (services/index.ts:197-199 — chỉ truyền `values`
 * của đúng 4 field), toast.success/error nguyên văn, `form.reset()`,
 * auto-hide success sau 6s, state `submitting` (nút "Đang gửi...").
 *
 * Settings-driven (contract §5 — hide-on-absent, ZERO placeholder; 3 hàng
 * info "123 Nguyễn Trãi / 0901 234 567 / lienhe@store3d.com" bị T3-plan4 XOÁ
 * và KHÔNG quay lại): address / hotline / email / supportHours /
 * socialLinks.{facebook,zalo,instagram}. Với settings `{}` (local gate) toàn
 * bộ block trên ẩn — form vẫn hoạt động.
 */

const hasText = (value?: string): value is string =>
  typeof value === 'string' && value.trim().length > 0

const SOCIALS = [
  { key: 'facebook', label: 'Facebook', short: 'FB' },
  { key: 'zalo', label: 'Zalo', short: 'ZL' },
  { key: 'instagram', label: 'Instagram', short: 'IG' },
] as const

/**
 * OMISSION (decision #8 — FAQ giữ MỖI mục platform-neutral how-to; business
 * policy promise → omit). contact.html:403-435 có 3 mục, giữ 1:
 *   GIỮ  : "STORE 3D nhận in những định dạng file nào?" (how-to chuẩn file)
 *   OMITEM: "Thời gian in theo yêu cầu mất bao lâu?" — promise timeframe in
 *           24h–72h, không có field server nào cam kết → bỏ.
 *   OMITEM: "Chính sách giao nhận mô hình dễ vỡ?" — chính sách đóng gói +
 *           cam kết "1 đổi 1 ngay lập tức" (returns promise) → bỏ.
 * Copy còn lại giữ NGUYÊN verbatim từ design.
 */
const FAQ_ITEMS = [
  {
    icon: FileText,
    question: 'STORE 3D nhận in những định dạng file nào?',
    answer:
      'Hệ thống chấp nhận các file chuẩn: .STL, .OBJ, .STEP, .3MF. Nếu bạn chỉ có ảnh phác thảo ý tưởng 2D, đội ngũ 3D Modeler của chúng tôi hỗ trợ dựng file 3D tính phí riêng.',
  },
]

interface InfoCard {
  icon: typeof MapPin
  title: string
  value: string
  valueClassName?: string
  note?: string
}

const contactSchema = z.object({
  // Mirror server/src/validators/contact.ts:4 — trim().min(2).max(100)
  fullname: z.string().trim().min(2, 'Vui lòng nhập họ và tên').max(100, 'Họ tên tối đa 100 ký tự'),
  // Mirror server :5 — .email().max(100)
  email: z.string().email('Email không hợp lệ').max(100, 'Email tối đa 100 ký tự'),
  // Mirror server :6 — regex /^[0-9+\-\s]{8,15}$/
  phone: z.string().regex(/^[0-9+\-\s]{8,15}$/, 'Số điện thoại không hợp lệ'),
  // Mirror server :7 — trim().min(1).max(2000)
  message: z.string().trim().min(1, 'Vui lòng nhập nội dung').max(2000, 'Nội dung tối đa 2000 ký tự'),
})

type ContactValues = z.infer<typeof contactSchema>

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

  /**
   * 3 thẻ thông tin (contact.html:176-218) — GIÁ TRỊ LẤY TỪ SETTINGS, không
   * hardcode ("45 Tràng Tiền" / "1900 1234" / "support@store3d.vn" là số liệu
   * mock của design → không bao giờ ship; decision #4/#10).
   * Omitted sub-lines (không có backing, không bịa):
   * - Thẻ hotline "Hỗ trợ từ 08:30 – 21:00 hàng ngày." → timeframe cứng → thay
   *   bằng `supportHours` thật KHI owner set, ẩn khi vắng.
   * - Thẻ email "Phản hồi báo giá file 3D trong 2 giờ làm việc." → business
   *   policy promise → OMITEM.
   * - Thẻ hotline "Kỹ thuật / Zalo: 0988 333 3D" → không có key settings → omit.
   */
  const infoCards: (InfoCard | null)[] = [
    address
      ? {
          icon: MapPin,
          title: 'Hệ thống Showroom',
          value: address,
          valueClassName: 'text-sm text-muted-foreground leading-relaxed',
          note: 'Mở cửa đón khách trải nghiệm trực tiếp.',
        }
      : null,
    hotline
      ? {
          icon: Phone,
          title: 'Hotline & Tư vấn kỹ thuật',
          value: hotline,
          valueClassName: 'text-lg font-bold text-primary',
          note: supportHours ? `Hỗ trợ: ${supportHours}` : undefined,
        }
      : null,
    email
      ? {
          icon: Mail,
          title: 'Email liên hệ & Đặt in 3D',
          value: email,
          valueClassName: 'text-sm text-muted-foreground leading-relaxed',
        }
      : null,
  ]
  const visibleInfoCards = infoCards.filter((card): card is InfoCard => card !== null)

  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { fullname: '', email: '', phone: '', message: '' },
  })

  // PRESERVED byte-equivalent: submit → contactApi.submit(values) → toast +
  // reset + auto-hide (logic cũ không đổi; chỉ phần render design mới).
  const onSubmit = async (values: ContactValues) => {
    setSubmitting(true)
    try {
      await contactApi.submit(values)
      setSent(true)
      form.reset()
      toast.success('Gửi liên hệ thành công', { description: 'Store 3D sẽ phản hồi bạn trong thời gian sớm nhất.' })
      setTimeout(() => setSent(false), 6000)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const hasSideColumn = Boolean(supportHours || hotline || email || socials.length > 0)

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumb className="mb-6" items={[{ label: 'Liên hệ' }]} />

      {/* Hero (contact.html:164-174) — verbatim. Giờ "(8:30 – 21:00)" trong
          eyebrow là số liệu mock → suffix chỉ render khi `supportHours` set
          (cùng pattern chat subtitle, decision #10). */}
      <section className="mx-auto mb-10 max-w-3xl space-y-4 text-center">
        <div className="border-border bg-muted text-primary inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold tracking-widest uppercase">
          <span className="bg-primary size-2 animate-pulse rounded-full" />
          HỖ TRỢ &amp; TƯ VẤN{supportHours ? ` (${supportHours})` : ''}
        </div>
        <h1 className="text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">
          Liên hệ với <span className="text-primary">STORE 3D</span>
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
          Bạn cần tư vấn mô hình Resin 8K, đặt in theo yêu cầu custom riêng hoặc có câu hỏi về đơn
          hàng? Đội ngũ chuyên gia và kỹ thuật viên chế tác STORE 3D luôn sẵn sàng đồng hành cùng bạn.
        </p>
      </section>

      {/* 3 thẻ thông tin (contact.html:176-218) — mỗi thẻ ẩn khi settings
          key vắng (§5). settings {} ⇒ toàn bộ section không render. */}
      {visibleInfoCards.length > 0 && (
        <section className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {visibleInfoCards.map((card) => (
            <div
              key={card.title}
              className="border-border/60 bg-card group relative overflow-hidden rounded-xl border p-6 transition-all duration-300 hover:border-primary/60"
            >
              <div className="bg-muted text-primary mb-4 flex size-12 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-110">
                <card.icon className="size-6" aria-hidden="true" />
              </div>
              <h2 className="mb-2 text-lg font-bold">{card.title}</h2>
              <p className={cn('mb-3 break-words', card.valueClassName)}>{card.value}</p>
              {card.note && (
                <p className="text-primary flex items-center gap-1.5 text-xs font-medium">
                  <span className="bg-primary size-1.5 rounded-full" />
                  {card.note}
                </p>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Settings {} ⇒ cột phải trống → form chiếm full width (không dùng
          grid-cols-12 vì 1 child sẽ chỉ span 1 cột). */}
      <section
        className={cn('grid items-start gap-8', hasSideColumn && 'lg:grid-cols-12')}
      >
        {/* CỘT TRÁI: form (contact.html:221-302) — server fields ONLY.
            OMISSION (decision #4, không có contract server):
            - select "Chủ đề / Dịch vụ quan tâm" (contact.html:254-267):
              POST /contact không nhận `subject` — Zod strip keys lạ nên giá trị
              bị mất lặng lẽ (server/src/validators/contact.ts:3-8) → OMIT.
            - dropzone "Đính kèm file 3D hoặc hình ảnh phác thảo (Tùy chọn)"
              (contact.html:268-283):
              không có endpoint upload/attachment nào — contactService.submit
              chỉ nhận string fields (server/src/services/contactService.ts:22-31)
              → OMIT. */}
        <div className={cn('border-border bg-card rounded-2xl border p-6 md:p-8', hasSideColumn ? 'lg:col-span-7' : '')}>
          <div className="mb-6">
            <span className="text-primary text-xs font-semibold tracking-wider uppercase">
              Biểu mẫu tiếp nhận
            </span>
            <h2 className="mt-1 text-xl font-bold md:text-2xl">Gửi yêu cầu trực tuyến</h2>
            <p className="text-muted-foreground mt-1 text-xs md:text-sm">
              Điền đầy đủ thông tin bên dưới để kỹ thuật viên phản hồi chi tiết giải pháp in và vật
              liệu phù hợp nhất.
            </p>
          </div>

          <Form {...form}>
            {/* noValidate: tắt native browser validation để lỗi hiện INLINE
                theo schema (mirror server) thay vì tooltip của trình duyệt. */}
            <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
              <FormField
                control={form.control}
                name="fullname"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-medium">
                      Họ và tên <span className="text-destructive">*</span>
                    </FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          placeholder="Nguyễn Văn A"
                          className="pr-10"
                          {...field}
                          disabled={submitting}
                        />
                      </FormControl>
                      <User
                        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
                        aria-hidden="true"
                      />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-medium">
                        Địa chỉ Email <span className="text-destructive">*</span>
                      </FormLabel>
                      <div className="relative">
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="name@example.com"
                            className="pr-10"
                            {...field}
                            disabled={submitting}
                          />
                        </FormControl>
                        <AtSign
                          className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-medium">
                        Số điện thoại liên hệ <span className="text-destructive">*</span>
                      </FormLabel>
                      <div className="relative">
                        <FormControl>
                          <Input
                            type="tel"
                            placeholder="0912 345 678"
                            className="pr-10"
                            {...field}
                            disabled={submitting}
                          />
                        </FormControl>
                        <Phone
                          className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Chủ đề select + file dropzone OMIT — xem JSDoc đầu khối form. */}

              <FormField
                control={form.control}
                name="message"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-medium">
                      Nội dung tin nhắn &amp; Yêu cầu kỹ thuật <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Vui lòng mô tả chi tiết: Kích thước mô hình (dài x rộng x cao), loại vật liệu mong muốn (Resin 8K, PLA+, Tough...), độ chi tiết và thời hạn bàn giao..."
                        rows={5}
                        maxLength={2000}
                        className="resize-none"
                        {...field}
                        disabled={submitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-3">
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-primary text-primary-foreground w-full min-h-11 rounded-lg text-sm font-bold tracking-wide shadow-lg shadow-primary/20 hover:bg-primary/90"
                >
                  {submitting ? (
                    <span className="flex items-center gap-2">
                      <span className="size-4 animate-spin rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground" />
                      Đang gửi...
                    </span>
                  ) : (
                    <>
                      <Send className="size-4" aria-hidden="true" focusable="false" />
                      Gửi liên hệ ngay
                    </>
                  )}
                </Button>

                {/* Success state sau POST 201 — copy VERBATIM từ onsubmit
                    alert của contact.html:228 (design success copy). */}
                {sent && (
                  <p
                    role="status"
                    className="border-success/40 bg-success/10 text-success flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium"
                  >
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    Cảm ơn bạn! STORE 3D đã ghi nhận yêu cầu và sẽ liên hệ sớm.
                  </p>
                )}

                <p className="text-muted-foreground flex items-center justify-center gap-1.5 text-center text-xs">
                  <BadgeCheck className="text-primary size-3.5 shrink-0" aria-hidden="true" />
                  Cảm ơn bạn. Đội ngũ STORE 3D cam kết bảo mật thông tin và sẽ phản hồi trong vòng 24h
                  làm việc.
                </p>
              </div>
            </form>
          </Form>
        </div>

        {/* CỘT PHẢI (contact.html:304-357): giờ phục vụ + socials — TOÀN BỘ
            rows ẩn khi settings vắng. Map card + tabs "Hà Nội"/"TP. Hồ Chí Minh"
            (contact.html:358-398) OMIT (decision #4): ảnh external mock + không
            có map provider + `address` là 1 string không tách theo thành phố.
            Sub-claim "(Phí cước 1.000đ/phút)" (contact.html:324) OMIT: phí cố
            định không có settings backing. */}
        {hasSideColumn && (
          <div className="space-y-6 lg:col-span-5">
            <Card className="border-border rounded-2xl">
              <CardContent className="space-y-5 p-6">
                <div className="border-border flex items-center gap-2.5 border-b pb-3">
                  <Store className="text-primary size-5" aria-hidden="true" />
                  <h3 className="text-lg font-bold">Thời gian phục vụ &amp; Showroom</h3>
                </div>

                <div className="space-y-3.5 text-xs md:text-sm">
                  {supportHours && (
                    <div className="flex items-start gap-3">
                      <Clock className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Giờ mở cửa đón khách</p>
                        <p className="text-muted-foreground">{supportHours}</p>
                      </div>
                    </div>
                  )}
                  {hotline && (
                    <div className="flex items-start gap-3">
                      <Headphones className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Hotline hỗ trợ kỹ thuật</p>
                        <p className="text-primary font-bold">{hotline}</p>
                      </div>
                    </div>
                  )}
                  {email && (
                    <div className="flex items-start gap-3">
                      <Mail className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Email dịch vụ khách hàng</p>
                        <p className="text-primary font-medium break-all">{email}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Socials (contact.html:335-356): design show Facebook/
                    YouTube/TikTok/Discord — YouTube/TikTok/Discord KHÔNG có
                    settings key → omit (footer precedent FB/ZL/IG only);
                    URL chỉ lấy từ `settings.socialLinks` — không fake link. */}
                {socials.length > 0 && (
                  <div className="border-border border-t pt-4">
                    <p className="text-muted-foreground mb-2.5 text-xs font-medium">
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
                          className="border-border bg-secondary/50 text-foreground hover:border-primary/40 hover:text-primary inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors"
                        >
                          <span className="text-primary text-[10px] font-bold">{social.short}</span>
                          <span>{social.label}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </section>

      {/* FAQ (contact.html:400-436) — 1/3 mục giữ lại, xem FAQ_ITEMS JSDoc. */}
      <section className="border-border mt-10 border-t pt-10">
        <div className="mx-auto max-w-2xl space-y-6 text-center">
          <span className="text-primary text-xs font-semibold tracking-widest uppercase">
            Giải đáp thắc mắc
          </span>
          <h2 className="text-2xl font-bold">Câu hỏi thường gặp</h2>
          <p className="text-muted-foreground text-xs md:text-sm">
            Một số câu hỏi phổ biến nhất từ khách hàng khi đặt gia công và mua mô hình tại STORE 3D.
          </p>
        </div>
        <div
          className={cn(
            'mx-auto grid gap-6',
            FAQ_ITEMS.length === 1 ? 'max-w-md' : 'max-w-6xl md:grid-cols-3'
          )}
        >
          {FAQ_ITEMS.map((item) => (
            <div key={item.question} className="border-border/60 bg-card space-y-2.5 rounded-xl border p-5">
              <div className="text-primary flex items-center gap-2 text-sm font-bold">
                <item.icon className="size-4 shrink-0" aria-hidden="true" />
                <h3>{item.question}</h3>
              </div>
              <p className="text-muted-foreground text-xs leading-relaxed">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
