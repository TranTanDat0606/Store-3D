import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  Gamepad2,
  Headset,
  Home,
  Info,
  ShoppingBag,
  Truck,
} from 'lucide-react'
import { orderApi } from '@/services'
import { EmptyState } from '@/components/common/empty-state'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { ReviewProductAction } from '@/components/review/review-action'
import { useReviewEligibility } from '@/hooks/useReviewEligibility'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn, formatCurrency, formatDateTime, resolveImageUrl } from '@/lib'
import { getErrorMessage } from '@/services/apiClient'
import { orderCodeOf, PaymentChip, StatusChip, STATUS_LABELS } from './account-chips'
import { toast } from 'sonner'
import type { Order } from '@/types'

/**
 * Customer order detail → Figma `order-detail.png` (36:14408): "Hành trình đơn
 * hàng" card with status pill, "Sản phẩm trong đơn hàng", "Địa chỉ nhận hàng" +
 * support card, "Thông tin thanh toán".
 *
 * PRESERVED (logic untouched): fetch `orderApi.getById`, review-eligibility hook,
 * mini-game mount for completed orders, cancel API call + payload
 * (`cancelByUser(id, reason)` → POST { reason }), AlertDialog a11y.
 *
 * The shared account shell owns the page breadcrumb + <h1>, so this page starts
 * at the order-code card (h2). Timeline notes are derived from real fields only
 * (`createdAt` / `updatedAt`); steps without a timestamp read "Chưa cập nhật".
 * Omitted (no data source — logged): tax line, per-step carrier timestamps,
 * "Thanh toán minh hoạ" sample card.
 */

const MiniGameModal = lazy(() =>
  import('@/components/mini-game/mini-game-modal').then((m) => ({ default: m.MiniGameModal }))
)

/** overlays-spec cancel reasons, verbatim (select options 1-4 + "other"). */
const CANCEL_REASONS = [
  'Đặt nhầm sản phẩm / muốn đổi mẫu khác',
  'Tìm thấy giá hoặc tùy chọn phù hợp hơn',
  'Muốn đổi địa chỉ nhận hàng hoặc phương thức COD',
  'Thời gian chế tác chưa phù hợp lịch cá nhân',
  'Lý do khác...',
] as const

const JOURNEY = [
  { key: 'pending', title: 'Đã đặt hàng', icon: ShoppingBag },
  { key: 'confirmed', title: 'Đã xác nhận', icon: CheckCircle2 },
  { key: 'shipping', title: 'Đang giao hàng', icon: Truck },
  { key: 'completed', title: 'Đã giao hàng', icon: Home },
] as const

const STATUS_STEP: Record<Exclude<Order['status'], 'cancelled'>, number> = {
  pending: 0,
  confirmed: 1,
  shipping: 2,
  completed: 3,
}

const cardCls = 'rounded-xl border border-[#E5E7EB] bg-white'
const cardTitleCls = 'text-[15px] leading-6 font-bold text-[#111827]'

export default function OrderDetailPage() {
  useDocumentTitle('Chi tiết đơn hàng')
  const { id } = useParams<{ id: string }>()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelNote, setCancelNote] = useState('')
  const [gameOpen, setGameOpen] = useState(false)

  const productIds: string[] =
    order?.items.map((i) => (typeof i.product === 'object' ? i.product._id : i.product)) ?? []
  const eligibilityMap = useReviewEligibility(productIds)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    orderApi
      .getById(id)
      .then((o) => {
        if (!cancelled) setOrder(o)
      })
      .catch(() => {
        if (!cancelled) setNotFound(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const handleCancelOrder = async () => {
    if (!order) return
    setCancelling(true)
    // Payload byte-preserved: POST /orders/:id/cancel { reason } — the optional
    // spec note rides along inside the same `reason` string (no new key).
    const composedReason = cancelNote.trim() ? `${cancelReason} — ${cancelNote.trim()}` : cancelReason
    try {
      const updated = await orderApi.cancelByUser(order._id, composedReason || undefined)
      setOrder(updated)
      setCancelDialogOpen(false)
      setCancelReason('')
      setCancelNote('')
      toast.success('Hủy đơn hàng thành công')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setCancelling(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (notFound || !order) {
    return (
      <EmptyState
        title="Không tìm thấy đơn hàng"
        description="Đơn hàng này không tồn tại hoặc không thuộc về tài khoản của bạn."
        action={
          <Button asChild>
            <Link to="/tai-khoan/don-hang">Quay lại danh sách đơn hàng</Link>
          </Button>
        }
      />
    )
  }

  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0)
  const isCancelled = order.status === 'cancelled'
  const currentStep = order.status === 'cancelled' ? -1 : STATUS_STEP[order.status]

  /** Real timestamps only: first step = createdAt, current step = updatedAt. */
  const stepNote = (i: number) => {
    if (i === 0) return formatDateTime(order.createdAt)
    if (i === currentStep) return formatDateTime(order.updatedAt)
    if (i < currentStep) return 'Đã hoàn tất'
    return 'Chưa cập nhật'
  }

  return (
    <div className="flex flex-col gap-6">
      {/* ================= ORDER HEADER ================= */}
      <div className={`${cardCls} flex flex-wrap items-start justify-between gap-4 p-5`}>
        <div className="min-w-0">
          <h2 className="font-mono text-[18px] leading-7 font-bold tracking-wide text-[#111827]">
            {orderCodeOf(order)}
          </h2>
          <p className="mt-1 text-[13px] leading-5 text-[#6B7280]">
            Đặt lúc {formatDateTime(order.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {order.status === 'completed' && (
            <Suspense fallback={null}>
              <button
                type="button"
                onClick={() => setGameOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E5E7EB] px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary"
              >
                <Gamepad2 className="size-4" />
                Nhận quà
              </button>
              <MiniGameModal open={gameOpen} onOpenChange={setGameOpen} orderId={order._id} />
            </Suspense>
          )}
          {order.status === 'pending' && (
            <button
              type="button"
              onClick={() => setCancelDialogOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#FECACA] px-4 text-[13px] font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2]"
            >
              <Ban className="size-4" />
              Hủy đơn hàng
            </button>
          )}
          <Link
            to="/tai-khoan/don-hang"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E5E7EB] px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary"
          >
            <ArrowLeft className="size-4" />
            Quay lại danh sách
          </Link>
        </div>
      </div>

      {/* ================= ORDER JOURNEY ================= */}
      <section className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className={cardTitleCls}>Hành trình đơn hàng</h2>
          <StatusChip status={order.status} />
        </div>

        {isCancelled ? (
          <div className="mx-5 mb-5 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] px-4 py-3 text-[13px] leading-6 text-[#B91C1C]">
            Đơn hàng này đã được hủy và không còn trong quy trình chế tác.
          </div>
        ) : (
          <>
            <ol className="grid grid-cols-1 gap-5 px-5 pt-1 pb-5 sm:grid-cols-4 sm:gap-0">
              {JOURNEY.map((step, i) => {
                const reached = i <= currentStep
                const isCurrent = i === currentStep
                const Icon = step.icon
                return (
                  <li key={step.key} className="flex gap-3 sm:flex-col sm:gap-0">
                    <div className="flex items-center sm:mb-3 sm:w-full">
                      <span
                        className={cn(
                          'z-10 flex size-8 shrink-0 items-center justify-center rounded-full',
                          reached ? 'bg-primary text-white' : 'bg-[#F3F4F6] text-[#9CA3AF]'
                        )}
                      >
                        <Icon className="size-4" aria-hidden />
                      </span>
                      {i < JOURNEY.length - 1 && (
                        <span
                          className={cn(
                            'ml-2 hidden h-px flex-1 sm:block',
                            i < currentStep ? 'bg-primary/40' : 'bg-[#E5E7EB]'
                          )}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'text-[13px] leading-5 font-semibold',
                          isCurrent
                            ? 'text-primary'
                            : reached
                              ? 'text-[#111827]'
                              : 'text-[#6B7280]'
                        )}
                      >
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-4 text-[#9CA3AF]">{stepNote(i)}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
            <div className="mx-5 mb-5 flex items-start gap-2 rounded-lg bg-[#FAFAFA] px-3.5 py-3">
              <Info className="mt-0.5 size-3.5 shrink-0 text-[#9CA3AF]" aria-hidden />
              <p className="text-[12px] leading-5 text-[#6B7280]">
                Đơn hàng đã được tiếp nhận. Email sẽ được gửi khi trạng thái thay đổi.
              </p>
            </div>
          </>
        )}
      </section>

      {/* ================= ITEMS ================= */}
      <section className={`${cardCls} overflow-hidden`}>
        <div className="border-b border-[#E5E7EB] px-5 py-4">
          <h2 className={cardTitleCls}>Sản phẩm trong đơn hàng</h2>
        </div>
        <div className="divide-y divide-[#F3F4F6] px-5">
          {order.items.map((item) => {
            const prod = typeof item.product === 'object' ? item.product : null
            const productId: string =
              typeof item.product === 'object' ? item.product._id : item.product
            const eligibility = eligibilityMap[productId]
            const category = prod && typeof prod.category === 'object' ? prod.category : null
            return (
              <div
                key={item._id}
                className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <Link
                    to={`/san-pham/${prod?.slug ?? ''}`}
                    className="size-24 shrink-0 overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]"
                  >
                    <img
                      src={resolveImageUrl(item.image)}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  </Link>
                  <div className="min-w-0">
                    {category && (
                      <p className="text-[11px] leading-4 font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
                        {category.name}
                      </p>
                    )}
                    <Link
                      to={`/san-pham/${prod?.slug ?? ''}`}
                      className="mt-0.5 line-clamp-2 text-[15px] leading-6 font-semibold text-[#111827] transition-colors hover:text-primary"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-1 text-[12px] leading-5 text-[#6B7280]">
                      {prod?.material ? `${prod.material} · ` : ''}Số lượng: {item.quantity}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <span className="text-[15px] leading-6 font-bold text-[#111827] tabular-nums">
                    {formatCurrency(item.price * item.quantity)}
                  </span>
                  <ReviewProductAction slug={prod?.slug} eligibility={eligibility} />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* ================= ADDRESS + PAYMENT ================= */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <section className={`${cardCls} p-5`}>
            <h2 className={cardTitleCls}>Địa chỉ nhận hàng</h2>
            {/* break-words: soft-wrap unbreakable user strings so the card never
                widens the grid track at 375/390. */}
            <div className="mt-4 space-y-1.5 text-[13px] leading-6 break-words text-[#4B5563]">
              <p className="text-[14px] leading-6 font-semibold text-[#111827]">
                {order.customer.name}
              </p>
              <p>
                {order.customer.phone} · {order.customer.email}
              </p>
              <p>{order.customer.address}</p>
              <p>
                Giao hàng tiêu chuẩn ·{' '}
                {order.shipping > 0 ? formatCurrency(order.shipping) : 'Miễn phí'}
              </p>
              {order.note && (
                <p>
                  <span className="text-[#6B7280]">Ghi chú:</span> {order.note}
                </p>
              )}
            </div>
            <div className="mt-4 border-t border-[#E5E7EB] pt-4">
              <p className="text-[12px] leading-5 text-[#6B7280]">
                Dự kiến giao trong 3–5 ngày làm việc sau khi xác nhận. Mã vận đơn sẽ xuất hiện ngay
                khi đơn được bàn giao.
              </p>
            </div>
          </section>

          <section className={`${cardCls} flex items-start gap-4 p-5`}>
            <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-full">
              <Headset className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="text-[14px] leading-6 font-semibold text-[#111827]">
                Chúng tôi luôn sẵn sàng hỗ trợ
              </h2>
              <p className="mt-1 text-[12px] leading-5 break-words text-[#6B7280]">
                Cung cấp mã{' '}
                <span className="font-mono font-semibold text-[#111827]">{orderCodeOf(order)}</span>{' '}
                khi liên hệ.
              </p>
              <Link
                to="/lien-he"
                className="text-primary mt-1 inline-flex items-center gap-1 text-[13px] font-semibold transition-colors hover:underline"
              >
                Liên hệ hỗ trợ
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </section>
        </div>

        <section className={`${cardCls} h-fit p-5`}>
          <h2 className={cardTitleCls}>Thông tin thanh toán</h2>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
            <span className="text-[13px] leading-6 break-words text-[#4B5563]">
              {order.payment.method === 'cash'
                ? 'Thanh toán khi nhận hàng (COD)'
                : 'Chuyển khoản ngân hàng (VietQR)'}
            </span>
            <PaymentChip status={order.payment.status} />
          </div>

          <dl className="mt-4 space-y-2.5 text-[13px] leading-6">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#6B7280]">Tạm tính ({totalQty} sản phẩm)</dt>
              <dd className="text-[#111827] tabular-nums">{formatCurrency(order.subtotal)}</dd>
            </div>
            {order.discount > 0 && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Giảm giá</dt>
                <dd className="text-[#16A34A] tabular-nums">-{formatCurrency(order.discount)}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#6B7280]">Phí giao hàng</dt>
              <dd className="text-[#111827] tabular-nums">
                {order.shipping > 0 ? formatCurrency(order.shipping) : 'Miễn phí'}
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
            <span className="text-[14px] font-semibold text-[#111827]">Tổng cộng</span>
            <span className="text-[20px] leading-7 font-bold text-[#111827] tabular-nums">
              {formatCurrency(order.total)}
            </span>
          </div>

          <p className="mt-3 text-[11px] leading-4 text-[#9CA3AF]">
            Tất cả giá được niêm yết bằng VNĐ.
          </p>
          {order.payment.status === 'paid' && order.paidAt && (
            <p className="mt-1 text-[11px] leading-4 text-[#9CA3AF]">
              Thanh toán lúc {formatDateTime(order.paidAt)}
            </p>
          )}
        </section>
      </div>

      {/* ============ CANCEL CONFIRMATION — overlays-spec TILE 02 (verbatim) ============
          role="alertdialog" + focus trap + Escape + focus return come from shadcn
          AlertDialog (Plan 2 overlay standards). */}
      <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <AlertDialogContent className="border-destructive/40 sm:max-w-md">
          <AlertDialogHeader className="flex-row items-start gap-3.5 text-left">
            <span className="border-destructive/30 bg-destructive/10 text-destructive flex size-10 shrink-0 items-center justify-center rounded-xl border">
              <Ban className="size-5" />
            </span>
            <div className="flex-1 space-y-1.5">
              <AlertDialogTitle className="leading-snug">
                Hủy đơn hàng{' '}
                <span className="text-primary font-mono font-black">{orderCodeOf(order)}</span>?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs leading-relaxed">
                Đơn hàng đang ở trạng thái{' '}
                <span className="text-accent font-medium">{STATUS_LABELS[order.status]}</span>. Sau khi
                hủy, phôi in 3D sẽ giải phóng khỏi hàng chờ xưởng chế tác.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>

          <div className="space-y-3.5 text-xs">
            <div>
              <label
                htmlFor="cancel-reason"
                className="text-foreground mb-1.5 flex items-center justify-between font-semibold"
              >
                <span>
                  Lý do hủy đơn hàng <span className="text-destructive">*</span>
                </span>
                <span className="text-muted-foreground text-[10px] font-normal">Bắt buộc</span>
              </label>
              <select
                id="cancel-reason"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="border-input bg-muted text-foreground focus:ring-ring flex w-full appearance-none rounded-lg border px-3 py-2 text-xs focus:outline-none focus:ring-1"
              >
                <option value="">Chọn lý do hủy đơn…</option>
                {CANCEL_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cancel-note"
                className="text-foreground mb-1.5 flex items-center justify-between font-semibold"
              >
                <span>
                  Ghi chú thêm cho 3D RUBY{' '}
                  <span className="text-muted-foreground text-[11px] font-normal">(tùy chọn)</span>
                </span>
                <span className="text-muted-foreground text-[10px]">Tối đa 200 ký tự</span>
              </label>
              <textarea
                id="cancel-note"
                rows={2}
                maxLength={200}
                value={cancelNote}
                onChange={(e) => setCancelNote(e.target.value)}
                placeholder="Chia sẻ thêm lý do để 3D RUBY cải thiện dịch vụ chế tác hoàn thiện..."
                className="border-input bg-muted text-foreground placeholder:text-muted-foreground focus:ring-ring w-full resize-none rounded-lg border p-2.5 text-xs focus:outline-none focus:ring-1"
              />
            </div>

            <div className="border-destructive/20 bg-background text-muted-foreground flex items-start gap-2 rounded-lg border p-2.5 text-[11px]">
              <Ban className="text-destructive mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                Nếu bạn đã thanh toán qua{' '}
                <span className="text-foreground font-semibold">VietQR</span>, hoàn tiền tự động vào
                tài khoản gốc trong vòng 24h làm việc. COD không phát sinh chi phí.
              </span>
            </div>
          </div>

          <AlertDialogFooter className="border-border/60 mt-2 border-t pt-3">
            <AlertDialogCancel className="min-h-11">Giữ đơn hàng</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 min-h-11"
              onClick={handleCancelOrder}
              disabled={cancelling || !cancelReason}
            >
              <Ban className="size-4" />
              {cancelling ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
