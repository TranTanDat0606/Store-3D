import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CheckCircle2, Clock, Package } from 'lucide-react'
import { orderApi } from '@/services'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { Pagination } from '@/components/common/pagination'
import { EmptyState } from '@/components/common/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { cn, formatCurrency, formatDateTime, resolveImageUrl } from '@/lib'
import {
  orderCodeOf,
  paymentMethodLabel,
  PaymentChip,
  StatusChip,
} from './account-chips'
import type { Order, PaginationMeta } from '@/types'

/**
 * Plan 4 T7 — orders list → `.stitch/designs/account-orders.html` (VN verbatim).
 *
 * PRESERVED: fetch `orderApi.mine({ page, limit: 10 })` (params byte-identical),
 * pagination + empty state, status/payment enum mapping (shared `account-chips`),
 * row → `/tai-khoan/don-hang/:id` detail navigation.
 *
 * Omitted from screen (logged):
 *  - Status filter chips "Tất cả (12) / Chờ xác nhận (1) …": the server's
 *    `GET /orders/mine` IGNORES `status` (orderService.ts listForUser filters
 *    `{user}` only; apiFeatures never receives a status) → chips would lie. Not wired.
 *  - Search input "Tìm mã đơn hoặc tên mô hình...": `/mine` passes no `searchFields`
 *    to apiFeatures → search is dropped server-side. Not wired.
 *  - Per-card actions with no existing implementation: "Thanh toán ngay" (QR),
 *    "Đánh giá sản phẩm"/"Mua lại" (list-level), "Xem hóa đơn VAT", "Mua lại toàn
 *    bộ đơn". Existing review/cancel actions live on the detail route (restyled there).
 *  - Timeline per-step timestamps (no step history in the Order model).
 * Timeline block rendered for completed orders only (exactly what the screen shows),
 * steps derived from the real `completed` status.
 */

const TIMELINE_STEPS = [
  { title: 'Đã xác nhận', desc: 'Kiểm duyệt file 3D' },
  { title: 'In & Xử lý Resin 8K', desc: 'Sấy UV & Hoàn thiện thủ công' },
  { title: 'Đang giao hàng', desc: 'Bàn giao đơn vị vận chuyển' },
  { title: 'Giao thành công', desc: '' },
] as const

export default function OrdersPage() {
  useDocumentTitle('Đơn hàng của tôi')
  const [orders, setOrders] = useState<Order[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    orderApi
      .mine({ page, limit: 10 })
      .then((res) => {
        if (cancelled) return
        setOrders(res.data)
        setMeta(res.pagination)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [page])

  return (
    <div className="flex flex-col gap-6">
      {/* Omitted (no server support — logged): status filter chips + search input
          (`/orders/mine` ignores `status` and drops `search`, see file header). */}

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-2xl" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          title="Chưa có đơn hàng"
          description="Bạn chưa đặt đơn hàng nào. Hãy khám phá cửa hàng của chúng tôi."
          icon={<Package className="size-7" />}
          action={
            <Link to="/san-pham" className="text-primary font-medium hover:underline">
              Mua sắm ngay
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          {orders.map((order) => {
            const qty = order.items.reduce((s, i) => s + i.quantity, 0)
            const isCompleted = order.status === 'completed'
            return (
              <article
                key={order._id}
                className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-colors hover:border-[#D1D5DB]"
              >
                {/* ---------- Card header ---------- */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-4 py-4 sm:px-5">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-[14px] font-bold tracking-wide text-[#111827]">
                      {orderCodeOf(order)}
                    </span>
                    <span className="text-[12px] leading-5 text-[#6B7280]">
                      Ngày đặt: {formatDateTime(order.createdAt)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip status={order.status} />
                    <PaymentChip status={order.payment.status} />
                  </div>
                </div>

                {/* ---------- Inline processing timeline (completed orders — decision #7:
                       no customer order-detail screen in design; detail stays on its
                       existing route, this block restyles the screen's timeline) ---------- */}
                {isCompleted && (
                  <div className="border-b border-[#E5E7EB] bg-[#FAFAFA] px-4 py-5 sm:px-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-[#4B5563] uppercase">
                        <Clock className="size-3.5 text-[#9CA3AF]" aria-hidden />
                        Tiến trình xử lý &amp; Chế tác mô hình
                      </p>
                      <span className="flex items-center gap-1 text-[11px] font-medium text-[#4B5563]">
                        <CheckCircle2 className="size-3.5" aria-hidden />
                        Đã giao thành công tới bạn
                      </span>
                    </div>
                    <ol className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                      {TIMELINE_STEPS.map((step, i) => (
                        <li key={step.title} className="flex flex-col items-start">
                          <div className="mb-2 flex w-full items-center">
                            <span
                              className={cn(
                                'z-10 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                                i === 3
                                  ? 'bg-primary text-white'
                                  : 'bg-[#E5E7EB] text-[#6B7280]'
                              )}
                            >
                              {i === 3 ? <CheckCircle2 className="size-3" /> : <Check className="size-2.5" />}
                            </span>
                            {i < 3 && <span className="ml-2 hidden h-px flex-1 bg-[#E5E7EB] sm:block" />}
                          </div>
                          <p
                            className={cn(
                              'text-[12px] font-semibold',
                              i === 3 ? 'text-primary' : 'text-[#4B5563]',
                            )}
                          >
                            {step.title}
                          </p>
                          {step.desc && (
                            <p className="mt-0.5 text-[11px] text-[#9CA3AF]">{step.desc}</p>
                          )}
                          {i === 3 && (
                            <p className="mt-0.5 text-[10px] text-[#9CA3AF]">
                              Người nhận: {order.customer.name}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* ---------- Items + total ---------- */}
                <div className="px-4 sm:px-5">
                  <div className="flex flex-col gap-5 py-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1 divide-y divide-[#F3F4F6]">
                      {order.items.map((item) => (
                        <div
                          key={item._id}
                          className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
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
                              <p className="truncate text-[14px] leading-5 font-semibold text-[#111827]">
                                {item.name}
                              </p>
                              <p className="mt-1 text-[12px] leading-5 text-[#6B7280]">
                                Số lượng:{' '}
                                <span className="font-semibold text-[#111827]">{item.quantity}</span>
                                <span className="mx-1.5 text-[#D1D5DB]">·</span>
                                Đơn giá {formatCurrency(item.price)}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 self-start text-[13px] font-semibold text-[#4B5563] tabular-nums sm:self-center">
                            {formatCurrency(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Total — right side of the body (Figma orders card) */}
                    <div className="shrink-0 border-t border-[#F3F4F6] pt-4 lg:min-w-[180px] lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 lg:text-right">
                      <p className="text-[12px] leading-5 text-[#6B7280]">Tổng thanh toán</p>
                      <p className="mt-1 text-[20px] leading-7 font-bold text-[#111827] tabular-nums">
                        {formatCurrency(order.total)}
                      </p>
                      <p className="mt-1 text-[11px] text-[#9CA3AF]">{qty} sản phẩm</p>
                      {order.shipping === 0 && (
                        <p className="mt-1 text-[11px] font-medium text-[#4B5563]">
                          Miễn phí vận chuyển
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* ---------- Footer note & action ---------- */}
                <div className="flex flex-col gap-3 border-t border-[#E5E7EB] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <p className="text-[12px] leading-5 text-[#6B7280]">
                    {isCompleted
                      ? 'Đã hoàn tất giao hàng. Cảm ơn bạn đã mua sắm!'
                      : order.payment.status === 'paid'
                        ? 'Đã thanh toán · Chúng tôi sẽ sớm xác nhận đơn hàng.'
                        : `${paymentMethodLabel(order.payment.method)} · Phí vận chuyển ${
                            order.shipping === 0 ? '0₫' : formatCurrency(order.shipping)
                          }`}
                  </p>
                  <Link
                    to={`/tai-khoan/don-hang/${order._id}`}
                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] px-5 text-[13px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary"
                  >
                    Xem chi tiết
                  </Link>
                </div>
              </article>
            )
          })}
          {meta && <Pagination meta={meta} onPageChange={setPage} />}
        </div>
      )}
    </div>
  )
}
