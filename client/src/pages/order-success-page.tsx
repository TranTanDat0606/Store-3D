import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Copy,
  Headset,
  Truck,
} from 'lucide-react'
import { orderApi } from '@/services'
import { getApiErrorInfo, type ApiErrorInfo } from '@/lib/apiError'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { toast } from 'sonner'
import { cn, formatCurrency, formatDateTime, resolveImageUrl } from '@/lib'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePublicSettings } from '@/hooks/usePublicSettings'
import type { Order, OrderStatus, PaymentStatus } from '@/types'

/**
 * Plan 4 T6 — order-success screen (`.stitch/designs/order-success.html`, VN verbatim).
 *
 * §3: every total on this page is a SERVER order field (`order.subtotal`,
 * `order.discount`, `order.shipping`, `order.total`) — no client recomputation.
 * §4: 404 → empty-state copy; other load failures → ErrorState with retry.
 * Design gaps (logged): the "Hóa đơn điện tử… đã gửi tới <email>" line is omitted
 * (the server only emails on payment success, not on order creation), the
 * delivery-hours chip + "Thời gian áp dụng đến hết tháng" are omitted (unbacked
 * business values per §5), and the hotline block is settings-driven hide-on-absent.
 */

const MiniGameModal = lazy(() =>
  import('@/components/mini-game/mini-game-modal').then((m) => ({ default: m.MiniGameModal })),
)

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
}

const STATUS_CHIP_STYLES: Record<OrderStatus, string> = {
  pending: 'border-warning/30 bg-warning/10 text-warning',
  confirmed: 'border-accent/30 bg-accent/10 text-accent',
  shipping: 'border-accent/30 bg-accent/10 text-accent',
  completed: 'border-success/30 bg-success/10 text-success',
  cancelled: 'border-destructive/30 bg-destructive/10 text-destructive',
}

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  paid: 'Đã thanh toán',
  unpaid: 'Chưa thanh toán',
  pending_payment: 'Chờ thanh toán',
}

function StatusChip({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
        STATUS_CHIP_STYLES[status] ?? 'border-border bg-muted text-muted-foreground'
      )}
    >
      {status === 'pending' && <span className="bg-warning h-1.5 w-1.5 animate-ping rounded-full" />}
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

export default function OrderSuccessPage() {
  useDocumentTitle('Đặt hàng thành công')
  const { id } = useParams<{ id: string }>()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<ApiErrorInfo | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [gameOpen, setGameOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const toastedRef = useRef(false)
  const { settings } = usePublicSettings()

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    orderApi
      .getById(id)
      .then((o) => {
        if (cancelled) return
        setOrder(o)
        if (!toastedRef.current) {
          toastedRef.current = true
          toast.success('Đặt hàng thành công!', {
            description: `Đơn hàng #${o._id.slice(-8).toUpperCase()} đã được tiếp nhận.`,
            duration: 4000,
          })
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getApiErrorInfo(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, reloadKey])

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <Skeleton className="mx-auto size-20 rounded-full" />
        <Skeleton className="mx-auto mt-6 h-8 w-64" />
        <Skeleton className="mt-8 h-40 w-full" />
        <Skeleton className="mt-4 h-64 w-full" />
      </div>
    )
  }

  // §4: 404 → empty-state copy
  if (loadError?.kind === 'not-found') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <EmptyState
          title="Không tìm thấy đơn hàng"
          description={loadError.message}
          icon={<ClipboardList className="size-7" />}
          action={
            <Button asChild>
              <Link to="/">Về trang chủ</Link>
            </Button>
          }
        />
      </div>
    )
  }

  if (loadError || !order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <ErrorState
          message={loadError?.message}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      </div>
    )
  }

  const orderCode = order.payment.orderCode ?? `#${order._id.slice(-8).toUpperCase()}`
  const isCancelled = order.status === 'cancelled'

  const copyOrderCode = async () => {
    try {
      await navigator.clipboard.writeText(orderCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Không thể sao chép, vui lòng chép thủ công')
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      {/* ==================== STEPPER (flow complete) ==================== */}
      <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-4 sm:gap-4 sm:px-6">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="bg-primary flex size-5 shrink-0 items-center justify-center rounded-full text-white sm:size-7">
            <CheckCircle2 className="size-3 sm:size-4" aria-hidden />
          </span>
          <span className="text-[12px] leading-5 font-semibold whitespace-nowrap text-[#111827] sm:text-[13px]">
            Giỏ hàng
          </span>
        </div>
        <span className="bg-primary/30 h-px min-w-2 flex-1" />
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="bg-primary flex size-5 shrink-0 items-center justify-center rounded-full text-white sm:size-7">
            <CheckCircle2 className="size-3 sm:size-4" aria-hidden />
          </span>
          <span className="text-[12px] leading-5 font-semibold whitespace-nowrap text-[#111827] sm:text-[13px]">
            Thanh toán
          </span>
        </div>
        <span className="bg-primary/30 h-px min-w-2 flex-1" />
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="bg-primary flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white sm:size-7 sm:text-[12px]">
            3
          </span>
          <span className="text-[12px] leading-5 font-semibold whitespace-nowrap text-[#111827] sm:text-[13px]">
            Hoàn tất
          </span>
        </div>
      </div>

      {/* ==================== SUCCESS HERO ==================== */}
      <section className="mx-auto mt-10 max-w-2xl text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#ECFDF5]">
          <CheckCircle2 className="size-8 text-[#16A34A]" aria-hidden />
        </div>
        <h1 className="mt-5 text-[30px] leading-10 font-bold text-[#111827] sm:text-[34px] sm:leading-[42px]">
          Đặt hàng thành công!
        </h1>
        <p className="mt-3 text-[14px] leading-6 text-[#6B7280]">
          Cảm ơn {order.customer.name}! Một hành trình lắp ghép mới đang chờ bạn.
        </p>
        {/* Deviation (logged): design's "Thông tin đơn hàng đã được gửi đến <email>"
            line omitted — the server only sends email on payment success, not on
            order creation; showing it would be a fabricated claim. */}
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to={`/tai-khoan/don-hang/${order._id}`}
            className="bg-primary hover:bg-primary/90 inline-flex h-11 w-full items-center justify-center rounded-lg px-6 text-[13px] font-semibold text-white transition-colors sm:w-auto"
          >
            Xem đơn hàng
          </Link>
          <Link
            to="/san-pham"
            className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-[#E5E7EB] px-6 text-[13px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary sm:w-auto"
          >
            Tiếp tục mua sắm
          </Link>
        </div>

        {isCancelled && (
          <div className="mt-6 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] px-4 py-3 text-[13px] font-semibold text-[#B91C1C]">
            Đơn hàng đã bị hủy
          </div>
        )}
      </section>

      {/* ==================== ORDER META BAR ==================== */}
      <section className="mt-8 grid grid-cols-2 gap-y-4 rounded-xl border border-[#E5E7EB] bg-white px-5 py-4 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-[#E5E7EB]">
        <div className="sm:px-4 sm:first:pl-0">
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[#9CA3AF] uppercase">
            Mã đơn hàng
          </p>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-mono text-[13px] leading-5 font-bold text-[#111827]">
              {orderCode}
            </span>
            <button
              type="button"
              onClick={() => void copyOrderCode()}
              title="Sao chép mã đơn"
              aria-label="Sao chép mã đơn hàng"
              className={cn(
                'text-[#9CA3AF] transition-colors hover:text-primary',
                copied && 'text-primary'
              )}
            >
              <Copy className="size-3.5" />
            </button>
          </div>
          <span className="sr-only" aria-live="polite">
            {copied ? 'Đã sao chép mã đơn hàng' : ''}
          </span>
        </div>
        <div className="sm:px-4">
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[#9CA3AF] uppercase">
            Ngày đặt hàng
          </p>
          <p className="mt-1 text-[13px] leading-5 font-medium text-[#111827]">
            {formatDateTime(order.createdAt)}
          </p>
        </div>
        <div className="sm:px-4">
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[#9CA3AF] uppercase">
            Trạng thái
          </p>
          <div className="mt-1">
            <StatusChip status={order.status} />
          </div>
        </div>
        <div className="text-left sm:px-4 sm:pr-0 sm:text-right">
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[#9CA3AF] uppercase">
            Tổng thanh toán
          </p>
          <p className="mt-1 text-[15px] leading-6 font-bold text-[#111827] tabular-nums">
            {formatCurrency(order.total)}
          </p>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        {/* ==================== LEFT: ITEMS + NEXT STEPS ==================== */}
        <div className="flex min-w-0 flex-col gap-5">
          <section className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-5 py-4">
              <h2 className="text-[15px] leading-6 font-bold text-[#111827]">Sản phẩm đã đặt</h2>
              <span className="text-[12px] leading-5 text-[#6B7280]">
                {order.items.length} sản phẩm
              </span>
            </div>
            <div className="divide-y divide-[#F3F4F6] px-5">
              {order.items.map((item) => {
                const prod = typeof item.product === 'object' ? item.product : null
                const category = prod && typeof prod.category === 'object' ? prod.category : null
                return (
                  <div
                    key={item._id}
                    className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <div className="size-24 shrink-0 overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
                        <img
                          src={resolveImageUrl(item.image)}
                          alt={item.name}
                          loading="lazy"
                          decoding="async"
                          className="size-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        {category && (
                          <p className="text-[11px] leading-4 font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
                            {category.name}
                          </p>
                        )}
                        <p className="mt-0.5 line-clamp-2 text-[15px] leading-6 font-semibold text-[#111827]">
                          {item.name}
                        </p>
                        <p className="mt-1 text-[12px] leading-5 text-[#6B7280]">
                          {prod?.material ? `${prod.material} · ` : ''}Số lượng: {item.quantity}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[15px] leading-6 font-bold text-[#111827] tabular-nums sm:self-center">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="text-[15px] leading-6 font-bold text-[#111827]">
              Điều gì sẽ diễn ra tiếp theo?
            </h2>
            <div className="mt-4 space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#FAFAFA] text-[#6B7280]">
                  <ClipboardList className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="text-[13px] leading-5 font-semibold text-[#111827]">
                    Chúng tôi xác nhận đơn hàng
                  </p>
                  <p className="mt-0.5 text-[12px] leading-5 text-[#6B7280]">
                    Bạn sẽ nhận email khi đơn hàng được xác nhận.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#FAFAFA] text-[#6B7280]">
                  <Truck className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="text-[13px] leading-5 font-semibold text-[#111827]">
                    Chuẩn bị và giao hàng
                  </p>
                  <p className="mt-0.5 text-[12px] leading-5 text-[#6B7280]">
                    Theo dõi tiến trình trong mục Đơn hàng của tôi.
                  </p>
                </div>
              </div>
            </div>

            {/* Existing gate preserved: mini-game only unlocks for completed orders. */}
            {order.status === 'completed' && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-4">
                <p className="text-[12px] leading-5 text-[#6B7280]">
                  Đơn đã hoàn tất — chơi mini-game để nhận mã giảm giá.
                </p>
                <button
                  type="button"
                  onClick={() => setGameOpen(true)}
                  className="bg-primary hover:bg-primary/90 inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[12px] font-semibold text-white transition-colors"
                >
                  Chơi ngay
                  <ChevronRight className="size-3.5" aria-hidden />
                </button>
              </div>
            )}
          </section>
        </div>

        {/* ==================== RIGHT: DELIVERY + PAYMENT ==================== */}
        <div className="flex min-w-0 flex-col gap-5">
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="text-[15px] leading-6 font-bold text-[#111827]">Thông tin giao hàng</h2>
            <div className="mt-3 space-y-1 text-[13px] leading-6 break-words text-[#4B5563]">
              <p className="font-semibold text-[#111827]">{order.customer.name}</p>
              <p>
                {order.customer.phone} · {order.customer.email}
              </p>
              <p>{order.customer.address}</p>
              <p>
                Giao hàng tiêu chuẩn ·{' '}
                {order.shipping > 0 ? formatCurrency(order.shipping) : 'Miễn phí'}
              </p>
            </div>
            <div className="mt-3 border-t border-[#E5E7EB] pt-3">
              <p className="text-[12px] leading-5 text-[#6B7280]">
                Dự kiến 3–5 ngày làm việc sau khi xác nhận.
              </p>
            </div>
          </section>

          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="text-[15px] leading-6 font-bold text-[#111827]">Thanh toán</h2>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
              <span className="text-[13px] leading-6 text-[#4B5563]">
                {order.payment.method === 'cash'
                  ? 'Thanh toán khi nhận hàng (COD)'
                  : 'Chuyển khoản ngân hàng (VietQR)'}
              </span>
              <span
                className={cn(
                  'inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                  order.payment.status === 'paid'
                    ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]'
                    : order.payment.status === 'pending_payment'
                      ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                      : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]'
                )}
              >
                {PAYMENT_LABELS[order.payment.status] ?? order.payment.status}
              </span>
            </div>

            <dl className="mt-3 space-y-2 text-[13px] leading-6">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Tạm tính ({order.items.length} sản phẩm)</dt>
                <dd className="text-[#111827] tabular-nums">{formatCurrency(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                /* Added row (logged deviation): hiding the server discount would break
                   the subtotal → total reconciliation. */
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#6B7280]">Giảm giá voucher</dt>
                  <dd className="font-medium text-[#16A34A] tabular-nums">
                    -{formatCurrency(order.discount)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Phí giao hàng</dt>
                <dd className="text-[#111827] tabular-nums">
                  {order.shipping > 0 ? formatCurrency(order.shipping) : 'Miễn phí'}
                </dd>
              </div>
            </dl>

            <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#E5E7EB] pt-3">
              <span className="text-[14px] font-semibold text-[#111827]">Tổng cộng</span>
              <span className="text-[20px] leading-7 font-bold text-[#111827] tabular-nums">
                {formatCurrency(order.total)}
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-4 text-[#9CA3AF]">
              Tất cả giá được niêm yết bằng VNĐ.
            </p>
          </section>
        </div>
      </div>

      {/* ==================== SUPPORT BAR ==================== */}
      <section className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-full">
            <Headset className="size-4" aria-hidden />
          </span>
          <p className="text-[13px] leading-5 break-words text-[#4B5563]">
            Bạn cần thay đổi thông tin hoặc có câu hỏi về đơn hàng?
            {settings.hotline && (
              <span className="ml-1 font-semibold text-[#111827]">{settings.hotline}</span>
            )}
          </p>
        </div>
        <Link
          to="/lien-he"
          className="text-primary inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold transition-colors hover:underline"
        >
          Liên hệ hỗ trợ
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </section>

      <Suspense fallback={null}>
        {gameOpen && (
          <MiniGameModal open={gameOpen} onOpenChange={setGameOpen} orderId={order._id} />
        )}
      </Suspense>
    </div>
  )
}
