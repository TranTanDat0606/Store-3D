import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Ban,
  Boxes,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Hourglass,
  Milestone,
  Printer,
  RotateCcw,
  Search,
  SearchX,
  Truck,
} from 'lucide-react'
import { orderApi, statsApi } from '@/services'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { API_URL } from '@/services/apiClient'
import { getApiErrorInfo } from '@/lib/apiError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
import { Pagination } from '@/components/common/pagination'
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/order/order-status-badge'
import { formatCurrency, formatDate, formatDateTime, resolveImageUrl } from '@/lib'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import type { Order, OrderStatus, PaginationMeta } from '@/types'

/**
 * PLAN 6 T5 — honest-omit ledger for `.stitch/designs/admin-orders.html` +
 * `admin-order-detail.html` (plan decisions #3/#4/#5/#6/#7 · survey §1.5/§1.6;
 * server contract = `orderQuerySchema` server/src/validators/order.ts:30-38,
 * `ALLOWED_NEXT_STATUS` server/src/services/orderService.ts:189-195,
 * `listAll` server/src/services/orderService.ts:421-457, `Order` model
 * server/src/models/Order.ts:23-51, routes server/src/routes/order.ts:9-18).
 *
 * STRUCTURE: the approved "detail screen" is itself a fixed RIGHT DRAWER over
 * the orders list (`admin-order-detail.html:345` — `aside.fixed right-0 …
 * w-full sm:w-[580px]` + backdrop, survey §1.6 "order drawer/panel (sibling of 1.5)"),
 * not a navigable page. Every section maps into a right-side drawer overlay
 * (existing shadcn `Sheet`, zero deps, same `w-full sm:580px` geometry as the
 * screen) opened from the row — zero navigation change, no new route (deviation
 * "detail drawer screen → list overlay drawer" logged; an earlier inline row
 * expand was rejected because the wide table forced the panel behind horizontal
 * scroll, hiding the screen content).
 *
 * Every screen slot without a real data source is omitted here, none rendered:
 * - **Status tabs "Tất cả 1.428 / …" counts** — real server values only: per-status
 *   counts = `GET /admin/stats/orders-by-status` (statsService.ts:169, admin-guarded),
 *   "Tất cả" + KPI totals = `pagination.total` (decision #4). Design's "Đang xử lý & in"
 *   step maps to server enum `confirmed` — server has NO "Đang in" state
 *   (OrderStatus enum Order.ts:4-10; survey §1.6) → design label kept, enum unchanged.
 * - **4 KPI cards** — labels/units verbatim; values = the same real counts
 *   (`orders-by-status` + `status=completed&from=<month start>` total — `from`/`to`
 *   are real `orderQuerySchema` params filtering `createdAt` orderService.ts:428-432).
 *   Sub-lines "Cần duyệt in gấp trong 30 phút", "Thời gian in TB 18.4h", "Đối tác
 *   hỏa tốc & GHN", "486.250.000 ₫" = fabricated (revenue sum = cross-page arithmetic,
 *   forbidden by decision #4) → omitted.
 * - **"Đồng bộ máy in tự động" pill, "Nhập file đối soát", "Tạo đơn ngoại phạm"** —
 *   no backing endpoints (survey §1.5) → omitted. **"Xuất Excel (.xlsx)"** = REAL
 *   `GET /admin/stats/export-excel` orders workbook (routes/stats.ts:14), same call
 *   the dashboard already uses (dashboard-page.tsx:169).
 * - **Row checkboxes / bulk actions, per-row "In phiếu" (print), "Xóa log hủy"
 *   (delete)** — no bulk/print/DELETE endpoints (routes/order.ts only PUT
 *   `/admin/:id/status`) → omitted.
 * - **Column "MÃ ĐƠN & GIAO VẬN" shipping badges "Hỏa tốc 2H / Tiêu chuẩn"** — no
 *   carrier/shipping-method field on `Order` → real `#` + `_id` suffix only
 *   (server has no `orderNumber`/`#ST3D-…` codes — survey §1.5).
 * - **Payment-method filter "VietQR/VNPAY/COD"** — NOT in `orderQuerySchema`
 *   (page/limit/sort/search/status/from/to only) → omitted; search/status/date are
 *   the server-wired filters.
 * - **Timeline per-step timestamps ("14:32 - Hôm nay", "Dự kiến 26/05") + history** —
 *   the `Order` model has NO statusHistory/audit field (Order.ts:23-51: only
 *   createdAt/updatedAt/paidAt) → timeline renders CURRENT-STATUS POSITION ONLY
 *   (steps up to `status` done/active, rest dimmed; cancelled = all dimmed + real
 *   "Đã hủy" chip). No fabricated step times or segments (JSDoc at TIMELINE_STEPS).
 * - **Detail item material chips ("Resin 8K Ultra"), list-price `<del>`/"(-33%)"** —
 *   `OrderItem` = name/image/price/quantity only (models/OrderItem.ts) → real
 *   unit price + line total (legacy math preserved). "Bảo hành gãy rụng khi vận
 *   chuyển", "Đã bao gồm VAT & bảo hiểm đóng gói xốp", "Cổng thanh toán: VietQR",
 *   Zalo chip, "Hotline: 1900 1234" footer = unsourced claims/fabricated contact → omitted.
 * - **Cancel dialog "Lý do hủy đơn hàng *" + note (storefront TILE 02 half)** — the
 *   admin endpoint `PUT /orders/admin/:id/status` accepts only `status` +
 *   `paymentStatus` (validators/order.ts:25-28, reason-free per survey §6.5) →
 *   minimal confirm per decision #7, reusing TILE 02's header/description + footer
 *   labels ("Giữ đơn hàng" / "Xác nhận hủy đơn", account/order-detail-page.tsx:279-368).
 *
 * Server transition map (orderService.ts:189-195): pending→[confirmed,cancelled],
 * confirmed→[shipping,cancelled], shipping→[completed], completed/cancelled→[].
 * DENIED transition = **400** "Không thể chuyển trạng thái đơn hàng ngược hoặc bỏ
 * qua các bước" (orderService.ts:476-480); **409** = concurrent-admin guard miss
 * only (assertTransitionApplied orderService.ts:78-83) and is toasted ONCE globally
 * by apiClient.ts:32-33 — this page's catches SKIP 409 to avoid double-handling
 * (decision #6); no inline conflict UI anywhere.
 *
 * Detail actions map to real endpoint capabilities only:
 * "Xác nhận đơn" (screen-verbatim) = pending→confirmed; next-step buttons for
 * confirmed/shipping are honest labels for the real next transitions (undesigned
 * states); "Hủy đơn" = cancel confirm → cancelled (restores stock + coupon,
 * orderService.ts:509-517 — the dialog's "phôi in 3D sẽ giải phóng" copy is
 * therefore server-true); "Đánh dấu đã nhận tiền" = same-status no-op update with
 * `paymentStatus:'paid'` (allowed orderService.ts:474-481, validator unpaid|paid).
 * "In phiếu chế tác" print = no endpoint → omitted. Timeline header/footer
 * hotline "8:30 – 21:00 · 1900 1234" = fabricated → omitted.
 */

/** Server `OrderStatus` enum order (models/Order.ts:4-10) → design timeline step index. */
const STATUS_TO_STEP: Record<OrderStatus, number> = {
  pending: 0,
  confirmed: 1,
  shipping: 2,
  completed: 3,
  cancelled: -1,
}

/**
 * Screen copy (admin-order-detail.html:386-447) — verbatim VN.
 * No per-step timestamps: the server stores no status history (Order.ts:23-51),
 * so each step renders its real position state only (ledger).
 */
const TIMELINE_STEPS = [
  {
    title: '1. Chờ xác nhận',
    desc: 'Đơn mới tiếp nhận. Chờ duyệt file cắt lớp (slicing) & gọi điện thoại xác nhận với khách hàng.',
  },
  {
    title: '2. Đã xác nhận & Chế tác 3D',
    desc: 'Cắt lớp file 3D, nạp nhựa Resin 8K Ultra / PLA Pro và khởi chạy buồng in.',
  },
  {
    title: '3. Đang giao hàng',
    desc: 'Sấy UV hoàn tất, kiểm tra râu/gai chi tiết, bọc mút xốp chống sốc 3 lớp và bàn giao shipper.',
  },
  {
    title: '4. Hoàn tất',
    desc: 'Khách đồng kiểm tra sản phẩm mô hình thực tế và ký nhận bàn giao.',
  },
] as const

/** Timeline step icons (screen icons: hourglass_top / tune / local_shipping / check_circle). */
const STEP_ICONS = [Hourglass, Printer, Truck, CheckCircle2] as const

/** Screen status tabs → real `status` query values (counts = `orders-by-status` + `pagination.total`, ledger). */
const STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đang xử lý & in' },
  { value: 'shipping', label: 'Đang giao hàng' },
  { value: 'completed', label: 'Hoàn tất' },
  { value: 'cancelled', label: 'Đã hủy' },
] as const

/**
 * Row status select options (screen "TRẠNG THÁI & CHUYỂN BƯỚC" column,
 * admin-orders.html:512-518 verbatim — cancel option = "Hủy đơn").
 */
const TRANSITION_OPTIONS = [
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đang xử lý & in' },
  { value: 'shipping', label: 'Đang giao hàng' },
  { value: 'completed', label: 'Hoàn tất' },
  { value: 'cancelled', label: 'Hủy đơn' },
] as const

/** Figma status-chip palette for the row transition select. */
const STATUS_CHIP_CLASS: Record<OrderStatus, string> = {
  pending: 'bg-[#FEF3C7] text-[#B45309]',
  confirmed: 'bg-[#FEE2E2] text-[#B91C1C]',
  shipping: 'bg-[#DBEAFE] text-[#1D4ED8]',
  completed: 'bg-[#DCFCE7] text-[#15803D]',
  cancelled: 'bg-[#F3F4F6] text-gray-500',
}

// One-way workflow — an order may only move forward along this chain.
// Mirrors server ALLOWED_NEXT_STATUS (orderService.ts:189-195); admin can cancel
// from pending or confirmed.
const ALLOWED_NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: [],
  cancelled: [],
}

/**
 * Next-step hint + primary button (screen bottom bar "Quy trình xử lý tiếp
 * theo:"). `pending` copy is verbatim (admin-order-detail.html:637); the
 * confirmed/shipping labels are honest names for the real next transition in
 * `ALLOWED_NEXT_STATUS` (undesigned states, ledger). Terminal states → no bar action.
 */
const NEXT_STEP: Record<OrderStatus, { to: OrderStatus; hint: string; primary: string } | null> = {
  pending: { to: 'confirmed', hint: 'Chờ xác nhận → Đã xác nhận (Vào xưởng)', primary: 'Xác nhận đơn' },
  confirmed: { to: 'shipping', hint: 'Đã xác nhận → Đang giao hàng', primary: 'Bắt đầu giao hàng' },
  shipping: { to: 'completed', hint: 'Đang giao hàng → Hoàn tất', primary: 'Hoàn tất đơn' },
  completed: null,
  cancelled: null,
}

/** Real `_id`-derived code (server has no orderNumber field — ledger). */
const orderCodeOf = (o: Order) => `#${o._id.slice(-8).toUpperCase()}`

/** Server `PaymentMethod` enum → real labels (legacy mapping preserved). */
const paymentMethodLabel = (method: Order['payment']['method']) =>
  method === 'cash' ? 'COD' : 'Chuyển khoản'

function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="border-border">
          {['Mã đơn & giao vận', 'Khách hàng', 'Sản phẩm mô hình 3D', 'Ngày đặt', 'Tổng tiền', 'Thanh toán', 'Trạng thái & chuyển bước', 'Thao tác'].map((h) => (
            <TableHead key={h} className="text-muted-foreground">{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: rows }).map((_, i) => (
          <TableRow key={i} className="border-border">
            <TableCell><Skeleton className="h-4 w-24 bg-muted" /></TableCell>
            <TableCell>
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-28 bg-muted" />
                <Skeleton className="h-3 w-24 bg-muted" />
              </div>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-10 rounded-lg bg-muted" />
                <Skeleton className="h-3.5 w-32 bg-muted" />
              </div>
            </TableCell>
            <TableCell><Skeleton className="h-4 w-20 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-4 w-24 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-5 w-20 rounded-full bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-8 w-36 bg-muted" /></TableCell>
            <TableCell><Skeleton className="size-11 rounded-lg bg-muted" /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** KPI card matching the Figma five-card row. */
function OrderKpi({
  label,
  value,
  tone,
  note,
}: {
  label: string
  value: number
  tone: string
  note?: string
}) {
  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
      <span className="text-[12px] leading-5 font-medium text-[#6B7280]">{label}</span>
      <p className={cn('mt-3 text-[21px] leading-none font-bold tracking-tight tabular-nums sm:text-[26px]', tone)}>
        {value.toLocaleString('vi-VN')}
      </p>
      {note && (
        <p className="mt-2 truncate text-[11px] leading-4 text-[#6B7280]">{note}</p>
      )}
    </div>
  )
}

/** Detail drawer sections → two-column Figma layout inside the right Sheet. */
function OrderDetailPanel({
  order,
  onNext,
  onAskCancel,
  onMarkPaid,
}: {
  order: Order
  onNext: (status: OrderStatus) => void
  onAskCancel: () => void
  onMarkPaid: () => void
}) {
  const [copied, setCopied] = useState(false)
  const itemCount = order.items.reduce((s, it) => s + it.quantity, 0)
  const activeStep = STATUS_TO_STEP[order.status]
  const next = NEXT_STEP[order.status]
  const cancellable = ALLOWED_NEXT[order.status].includes('cancelled')

  const copyCode = () => {
    void navigator.clipboard.writeText(orderCodeOf(order)).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <div className="min-h-full space-y-5 bg-[#F9FAFB] p-4 text-sm sm:p-6">
      {/* ==================== HEADER ==================== */}
      <div className="border-b border-[#E5E7EB] pb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 pr-8">
            <p className="text-[10px] font-semibold tracking-[0.12em] text-[#6B7280] uppercase">
              Chi tiết đơn hàng
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <SheetTitle className="text-[21px] leading-tight font-bold text-[#111827] sm:text-[24px]">
                Đơn hàng <span className="font-mono text-[#DC2626]">{orderCodeOf(order)}</span>
              </SheetTitle>
              <Button
                variant="ghost"
                size="icon"
                onClick={copyCode}
                aria-label="Sao chép mã đơn"
                title="Sao chép mã"
                className="size-8 text-[#9CA3AF] hover:text-[#DC2626]"
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              </Button>
            </div>
            <p className="mt-1.5 text-[12px] leading-5 text-[#6B7280]">
              Đặt ngày {formatDateTime(order.createdAt)} · {itemCount} sản phẩm
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PaymentStatusBadge status={order.payment.status} />
            <OrderStatusBadge status={order.status} />
          </div>
        </div>
      </div>

      {/* ==================== NEXT-STEP CALLOUT ==================== */}
      {next ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FEF2F2] px-4 py-3.5">
          <div className="min-w-0">
            <p className="text-[13px] leading-5 font-semibold text-[#B91C1C]">
              {order.status === 'pending'
                ? 'Đơn đang chờ xác nhận'
                : order.status === 'confirmed'
                  ? 'Đơn đã xác nhận, chờ chuyển sang giao hàng'
                  : 'Đơn đang giao, chờ hoàn tất'}
            </p>
            <p className="mt-0.5 text-[12px] leading-5 text-[#7F1D1D]">
              {order.status === 'pending'
                ? 'Kiểm tra thông tin nhận hàng và sản phẩm trước khi chuyển sang chuẩn bị.'
                : next.hint}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {cancellable && (
              <Button
                variant="outline"
                onClick={onAskCancel}
                className="min-h-10 border-[#FCA5A5] bg-white text-[13px] font-semibold text-[#B91C1C] hover:border-[#B91C1C] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
              >
                <Ban className="size-4" aria-hidden="true" />
                Hủy đơn
              </Button>
            )}
            <Button
              onClick={() => onNext(next.to)}
              className="min-h-10 bg-[#DC2626] px-4 text-[13px] font-semibold text-white hover:bg-[#B91C1C]"
            >
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {next.primary}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F3F4F6] px-4 py-3.5">
          <p className="text-[13px] leading-5 text-[#4B5563]">
            {order.status === 'completed'
              ? 'Đơn hàng đã hoàn tất. Không còn bước chuyển trạng thái nào.'
              : 'Đơn hàng đã hủy — quy trình dừng tại trạng thái Đã hủy.'}
          </p>
        </div>
      )}

      {/* ==================== TWO COLUMNS ==================== */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Main column */}
        <div className="min-w-0 space-y-5">
          {/* Items + totals */}
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[15px] leading-6 font-bold text-[#111827]">Sản phẩm trong đơn</h3>
              <span className="text-[11px] text-[#6B7280]">{itemCount} sản phẩm</span>
            </div>

            <div className="mt-4 space-y-3">
              {order.items.map((item) => (
                <div
                  key={item._id}
                  className="flex gap-3 rounded-lg border border-[#E5E7EB] bg-white p-3"
                >
                  <div className="size-[64px] shrink-0 overflow-hidden rounded-md border border-[#E5E7EB] bg-[#F6F7F8]">
                    {item.image ? (
                      <img
                        src={resolveImageUrl(item.image)}
                        alt={item.name}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <Boxes className="size-5 text-[#D1D5DB]" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="line-clamp-2 text-[13px] leading-5 font-semibold text-[#111827]">
                        {item.name}
                      </h4>
                      <span className="shrink-0 text-[13px] font-bold text-[#111827] tabular-nums">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#F1F2F4] pt-1.5 text-[11px] text-[#6B7280]">
                      <span>{formatCurrency(item.price)} × {item.quantity}</span>
                      <span className="font-medium tabular-nums">SL {item.quantity}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <dl className="mt-5 space-y-2.5 border-t border-[#E5E7EB] pt-4 text-[12.5px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Tạm tính</dt>
                <dd className="font-medium text-[#111827] tabular-nums">{formatCurrency(order.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Phí giao hàng</dt>
                <dd className={cn('font-medium tabular-nums', order.shipping > 0 ? 'text-[#111827]' : 'text-[#15803D]')}>
                  {order.shipping > 0 ? formatCurrency(order.shipping) : '0 ₫'}
                </dd>
              </div>
              {order.discount > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-[#6B7280]">
                    Giảm giá
                    {order.coupon?.code && (
                      <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#DC2626]">
                        {order.coupon.code}
                      </span>
                    )}
                  </dt>
                  <dd className="font-medium text-[#DC2626] tabular-nums">-{formatCurrency(order.discount)}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-3 border-t border-[#E5E7EB] pt-3">
                <dt className="text-[13px] font-bold text-[#111827]">Tổng thanh toán</dt>
                <dd className="text-[18px] font-bold text-[#DC2626] tabular-nums">{formatCurrency(order.total)}</dd>
              </div>
            </dl>
          </section>

          {/* Payment */}
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[15px] leading-6 font-bold text-[#111827]">Thanh toán</h3>
              <PaymentStatusBadge status={order.payment.status} />
            </div>

            <p className="mt-4 text-[13px] font-semibold text-[#111827]">
              {paymentMethodLabel(order.payment.method)}
            </p>

            <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#F1F2F4] pt-3 text-[12.5px]">
              <span className="text-[#6B7280]">Số tiền đã thanh toán</span>
              <span className="font-semibold text-[#111827] tabular-nums">
                {order.payment.status === 'paid' ? formatCurrency(order.total) : '—'}
              </span>
            </div>

            {order.payment.orderCode && (
              <div className="mt-2 flex items-center justify-between gap-3 text-[12.5px]">
                <span className="text-[#6B7280]">Nội dung CK / Mã đối soát</span>
                <span className="rounded bg-[#F9FAFB] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#DC2626] ring-1 ring-[#E5E7EB]">
                  {order.payment.orderCode}
                </span>
              </div>
            )}

            {order.payment.status === 'unpaid' && (
              <div className="mt-3 flex justify-end border-t border-[#E5E7EB] pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onMarkPaid}
                  className="min-h-9 border-[#E5E7EB] bg-white text-[11px] font-semibold text-[#111827] hover:border-[#DC2626] hover:text-[#DC2626]"
                >
                  <Check className="size-3.5" />
                  Đánh dấu đã nhận tiền
                </Button>
              </div>
            )}
          </section>

          {/* Timeline — current-status position only (no history field). */}
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#111827]">
                <Milestone className="size-4 text-[#DC2626]" aria-hidden="true" />
                Tiến trình chế tác &amp; giao vận
              </h3>
              <span className="text-[11px] text-[#9CA3AF]">Quy trình 4 bước</span>
            </div>
            <ol className="relative space-y-5 pl-6 before:absolute before:top-2 before:bottom-2 before:left-2.5 before:w-px before:bg-[#E5E7EB]">
              {TIMELINE_STEPS.map((step, i) => {
                const done = activeStep >= 0 && i < activeStep
                const active = activeStep >= 0 && i === activeStep
                const Icon = STEP_ICONS[i]
                return (
                  <li key={step.title} className={cn('relative', !done && !active && 'opacity-60')}>
                    <span
                      className={cn(
                        'absolute top-0.5 -left-[27px] flex size-6 items-center justify-center rounded-full',
                        active
                          ? 'bg-[#DC2626] text-white ring-4 ring-[#DC2626]/10'
                          : done
                            ? 'border border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626]'
                            : 'border border-[#E5E7EB] bg-[#F9FAFB] text-[#9CA3AF]',
                      )}
                      aria-hidden
                    >
                      <Icon className="size-3" />
                    </span>
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn('flex items-center gap-1.5 text-[12px]', active ? 'font-bold text-[#111827]' : 'font-medium text-[#111827]')}>
                        {step.title}
                        {active && <span className="size-1.5 animate-pulse rounded-full bg-[#DC2626]" />}
                      </span>
                      {done && <CheckCircle2 className="size-3.5 shrink-0 text-[#15803D]" aria-label="Đã hoàn tất bước này" />}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-5 text-[#6B7280]">{step.desc}</p>
                  </li>
                )
              })}
            </ol>
          </section>
        </div>

        {/* Side column */}
        <div className="space-y-5">
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h3 className="text-[15px] leading-6 font-bold text-[#111827]">Khách hàng</h3>
            <p className="mt-4 text-[13px] font-semibold text-[#111827]">{order.customer.name}</p>
            <p className="mt-1 break-all text-[12px] text-[#6B7280]">{order.customer.email}</p>
            <p className="mt-1 text-[12px] text-[#6B7280] tabular-nums">{order.customer.phone}</p>
            <Link
              to="/admin/khach-hang"
              className="mt-4 inline-flex items-center gap-1 text-[12px] font-semibold text-[#DC2626] transition-colors hover:text-[#B91C1C]"
            >
              Xem danh sách khách hàng
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </section>

          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h3 className="text-[15px] leading-6 font-bold text-[#111827]">Địa chỉ giao hàng</h3>
            <p className="mt-4 text-[13px] font-semibold text-[#111827]">{order.customer.name}</p>
            <p className="mt-1 text-[12px] leading-5 text-[#6B7280]">{order.customer.address}</p>
            <p className="mt-1 text-[12px] text-[#6B7280] tabular-nums">{order.customer.phone}</p>

            <dl className="mt-4 space-y-2 border-t border-[#F1F2F4] pt-3 text-[12px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Phí giao hàng</dt>
                <dd className="font-medium text-[#111827] tabular-nums">
                  {order.shipping > 0 ? formatCurrency(order.shipping) : '0 ₫'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Mã vận đơn</dt>
                <dd className="font-medium text-[#6B7280]">Chưa có</dd>
              </div>
            </dl>

            {order.note && (
              <div className="mt-4 rounded-lg bg-[#F9FAFB] p-3">
                <p className="mb-1 text-[10px] font-semibold text-[#6B7280]">Ghi chú từ khách hàng</p>
                <p className="text-[11px] leading-5 text-[#4B5563] italic">{order.note}</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

export default function AdminOrdersPage() {
  useDocumentTitle('Quản lý đơn hàng')
  const [orders, setOrders] = useState<Order[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  /** Additive server-supported date filters (`orderQuerySchema.from/to` → createdAt range, ledger). */
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  /** Order shown in the right-side detail drawer (design's own drawer geometry). */
  const [detail, setDetail] = useState<Order | null>(null)
  /** Order targeted by the cancel confirm dialog (decision #7 minimal confirm). */
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null)

  /** Real per-status counts + totals (ledger): ordersByStatus + pagination.total values. */
  const [counts, setCounts] = useState<Partial<Record<OrderStatus, number>>>({})
  const [totalCount, setTotalCount] = useState(0)
  const [completedMonth, setCompletedMonth] = useState(0)
  const [statsLoading, setStatsLoading] = useState(true)
  const [statsKey, setStatsKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    orderApi
      .adminList({
        page,
        limit: 10,
        search: search || undefined,
        status: status || undefined,
        // Additive, server-supported (`orderQuerySchema.from/to` — orderService.ts:428-432).
        from: from || undefined,
        to: to || undefined,
      })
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
  }, [page, search, status, from, to])

  useEffect(() => {
    let cancelled = false
    setStatsLoading(true)
    const monthStart = new Date()
    monthStart.setDate(1)
    monthStart.setHours(0, 0, 0, 0)
    void Promise.all([
      statsApi.ordersByStatus(),
      orderApi.adminList({ limit: 1 }),
      orderApi.adminList({ limit: 1, status: 'completed', from: monthStart.toISOString() }),
    ])
      .then(([byStatus, allRes, completedRes]) => {
        if (cancelled) return
        const map: Partial<Record<OrderStatus, number>> = {}
        for (const row of byStatus) map[row.status] = row.count
        setCounts(map)
        setTotalCount(allRes.pagination.total)
        setCompletedMonth(completedRes.pagination.total)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setStatsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [statsKey])

  /**
   * Status transition via the real endpoint (PRESERVED legacy call + success
   * handling; catch now SKIPS 409 — apiClient.ts:32-33 already shows the single
   * global conflict toast, decision #6, no inline conflict UI).
   */
  const changeStatus = async (id: string, newStatus: OrderStatus) => {
    try {
      const updated = await orderApi.adminUpdateStatus(id, { status: newStatus })
      setOrders((prev) => prev.map((o) => (o._id === id ? updated : o)))
      setDetail((prev) => (prev?._id === id ? updated : prev)) // keep the open drawer in sync
      toast.success('Cập nhật trạng thái đơn hàng thành công', { duration: 4000 })
      setStatsKey((k) => k + 1)
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.status === 409) return // global toast already shown (apiClient.ts:32-33)
      toast.error(info.message)
    }
  }

  /** "Đánh dấu đã nhận tiền" — PRESERVED legacy payload byte-equivalent (same-status no-op + paymentStatus paid). */
  const markPaid = async (order: Order) => {
    try {
      await orderApi.adminUpdateStatus(order._id, { status: order.status, paymentStatus: 'paid' })
      const paid = { ...order, payment: { ...order.payment, status: 'paid' as const } }
      setOrders((prev) => prev.map((o) => (o._id === order._id ? paid : o)))
      setDetail((prev) => (prev?._id === order._id ? paid : prev))
      toast.success('Đã cập nhật trạng thái thanh toán', { duration: 4000 })
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.status === 409) return // global toast already shown (decision #6)
      toast.error(info.message)
    }
  }

  const handleRowStatusChange = (order: Order, value: string) => {
    if (value === 'cancelled') {
      // Destructive → confirm dialog first (decision #7); no direct transition.
      setCancelTarget(order)
      return
    }
    void changeStatus(order._id, value as OrderStatus)
  }

  const resetFilters = () => {
    setSearch('')
    setStatus('')
    setFrom('')
    setTo('')
    setPage(1)
  }

  const hasActiveFilters = Boolean(search.trim() || status || from || to)
  const firstItem = meta ? (meta.page - 1) * meta.limit + 1 : 0
  const lastItem = meta ? Math.min(meta.page * meta.limit, meta.total) : 0
  const tabCount = (value: string) => {
    if (value === '') return totalCount
    return counts[value as OrderStatus] ?? 0
  }
  const itemCount = (o: Order) => o.items.reduce((s, it) => s + it.quantity, 0)
  /** "NGÀY ĐẶT" time line (screen shows time + date split; both from real createdAt). */
  const timeOf = (v: string) => new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(v))

  return (
    <div className="space-y-6">
      {/* Page header per Figma `36:14998` */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-[#111827] lg:text-[30px]">
            Quản lý đơn hàng
          </h1>
          <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">
            Theo dõi thanh toán, xử lý và giao hàng trong cùng một nơi.
          </p>
        </div>
        {/* Real endpoint: `GET /admin/stats/export-excel` = the orders workbook (routes/stats.ts:14). */}
        <button
          type="button"
          onClick={() => window.open(`${API_URL}/admin/stats/export-excel`, '_blank')}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-[#E5E7EB] bg-white px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
        >
          <Download className="size-4" aria-hidden="true" />
          Xuất danh sách
        </button>
      </div>

      {/* 5 KPI cards per Figma (real counts only; fabricated sub-lines omitted — ledger). */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
        {statsLoading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[120px] rounded-xl bg-[#E5E7EB]" />)
        ) : (
          <>
            <OrderKpi label="Tất cả đơn hàng" value={totalCount} tone="text-[#111827]" />
            <OrderKpi label="Chờ xác nhận" value={counts.pending ?? 0} tone="text-[#DC2626]" />
            <OrderKpi label="Đang chuẩn bị" value={counts.confirmed ?? 0} tone="text-[#B45309]" />
            <OrderKpi label="Đang giao hàng" value={counts.shipping ?? 0} tone="text-[#2563EB]" />
            <OrderKpi
              label="Đã giao hàng"
              value={counts.completed ?? 0}
              tone="text-[#15803D]"
              note={`${completedMonth} đơn trong tháng`}
            />
          </>
        )}
      </section>

      {/* Paid-orders-pending confirmation callout (real pending count, no mock numbers). */}
      {!statsLoading && (counts.pending ?? 0) > 0 && (
        <button
          type="button"
          onClick={() => { setStatus('pending'); setPage(1) }}
          className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FEF2F2] px-4 py-3.5 text-left transition-colors hover:bg-[#FEE2E2]"
        >
          <span className="flex items-center gap-2.5 text-[13px] text-[#B91C1C]">
            <Hourglass className="size-4 shrink-0" aria-hidden="true" />
            Có {counts.pending} đơn đang chờ xác nhận.
          </span>
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#DC2626]">
            Xem đơn chờ xác nhận
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </span>
        </button>
      )}

      {/* ==================== MAIN PANEL: filters + table ==================== */}
      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        {/* Filter bar: search + status + date range + reset (server-supported params only). */}
        <div className="flex flex-col gap-2.5 border-b border-[#E5E7EB] p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:min-w-[240px]">
            <Search
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="Tìm mã đơn, tên khách hàng..."
              aria-label="Tìm đơn hàng"
              className="h-10 rounded-lg border-[#E5E7EB] bg-white pl-9 text-[13px] shadow-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
              <SelectTrigger
                className="col-span-2 h-10 w-full rounded-lg border-[#E5E7EB] bg-white text-[13px] shadow-none sm:col-auto sm:w-auto sm:min-w-[150px]"
                aria-label="Lọc theo trạng thái"
              >
                <SelectValue placeholder="Mọi trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Mọi trạng thái</SelectItem>
                {STATUS_TABS.filter((t) => t.value !== '').map((tab) => (
                  <SelectItem key={tab.value} value={tab.value}>
                    {tab.label} ({statsLoading ? '…' : tabCount(tab.value)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="date"
              value={from}
              onChange={(e) => { setFrom(e.target.value); setPage(1) }}
              aria-label="Từ ngày đặt"
              className="h-10 w-full min-w-0 rounded-lg border-[#E5E7EB] bg-white text-[12px] shadow-none sm:w-[145px]"
            />
            <span className="hidden text-xs text-gray-400 sm:inline" aria-hidden="true">–</span>
            <Input
              type="date"
              value={to}
              onChange={(e) => { setTo(e.target.value); setPage(1) }}
              aria-label="Đến ngày đặt"
              className="h-10 w-full min-w-0 rounded-lg border-[#E5E7EB] bg-white text-[12px] shadow-none sm:w-[145px]"
            />
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className="col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-gray-600 transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 sm:col-auto"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Đặt lại
            </button>
          </div>
        </div>

        {/* Meta line with the real pagination total (screen's revenue sum omitted — no cross-page aggregate). */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-5 py-3 text-[12px] text-gray-500 lg:px-6">
          <span>
            {meta?.total ?? 0} đơn hàng · Hiển thị {firstItem}–{lastItem}
          </span>
          <span>Sắp xếp: Mới nhất trước</span>
        </div>

        {loading ? (
          <TableSkeleton />
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-muted">
              <SearchX className="size-7 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">Không tìm thấy đơn hàng</p>
              <p className="mt-1 text-sm text-muted-foreground">Thử thay đổi từ khóa hoặc bộ lọc của bạn.</p>
            </div>
            {hasActiveFilters && (
              <Button variant="outline" size="sm" onClick={resetFilters} className="mt-1 min-h-11">
                Xóa bộ lọc
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F9FAFB] text-[10px] font-semibold tracking-[0.1em] text-gray-500 uppercase">
                  <th scope="col" className="py-3 pr-4 pl-5 font-semibold lg:pl-6">Mã đơn / Ngày đặt</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Khách hàng</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Thanh toán</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Tổng tiền</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th scope="col" className="py-3 pr-5 pl-4 text-right font-semibold lg:pr-6">Tác vụ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F4]">
                {orders.map((order) => {
                  const cancelled = order.status === 'cancelled'
                  return (
                    <tr
                      key={order._id}
                      className={cn('transition-colors hover:bg-[#FAFAFA]', cancelled && 'opacity-75 hover:opacity-100')}
                    >
                      <td className="py-4 pr-4 pl-5 align-top lg:pl-6">
                        <button
                          type="button"
                          onClick={() => setDetail(detail?._id === order._id ? null : order)}
                          className={cn(
                            'block font-semibold transition-colors hover:text-primary',
                            cancelled ? 'text-gray-400 line-through' : 'text-[#111827]',
                          )}
                          aria-haspopup="dialog"
                          aria-label={`Xem chi tiết đơn hàng ${orderCodeOf(order)}`}
                        >
                          {orderCodeOf(order)}
                        </button>
                        <span className="mt-0.5 block text-[11px] text-gray-400">
                          {formatDate(order.createdAt)} · {timeOf(order.createdAt)}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-top">
                        <span className="block font-medium text-[#111827]">{order.customer.name}</span>
                        <span className="mt-0.5 block max-w-[220px] truncate text-[11px] text-gray-400">
                          {order.items[0]?.name ?? '—'} · SL {itemCount(order)}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-top">
                        <span className="block text-[12px] text-[#111827]">{paymentMethodLabel(order.payment.method)}</span>
                        <span className="mt-0.5 block">
                          <PaymentStatusBadge status={order.payment.status} />
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right align-top">
                        <span className="block font-semibold text-[#111827] tabular-nums">{formatCurrency(order.total)}</span>
                        <span className={cn('block text-[10px]', order.discount > 0 ? 'text-primary' : 'text-gray-400')}>
                          {order.discount > 0
                            ? order.coupon?.code
                              ? `Đã áp ${order.coupon.code}`
                              : `Giảm ${formatCurrency(order.discount)}`
                            : order.shipping > 0
                              ? `Phí ship ${formatCurrency(order.shipping)}`
                              : 'Miễn phí ship'}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-top">
                        {/* Per-row transition select (server transition map; cancel routes through the confirm dialog). */}
                        <Select value={order.status} onValueChange={(v) => handleRowStatusChange(order, v)}>
                          <SelectTrigger
                            className={cn(
                              'h-8 w-[152px] rounded border-0 text-[11px] font-semibold shadow-none focus:ring-0',
                              STATUS_CHIP_CLASS[order.status],
                            )}
                            aria-label={`Trạng thái đơn ${orderCodeOf(order)}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {TRANSITION_OPTIONS.map((o) => {
                              const opt = o.value as OrderStatus
                              const selectable = opt === order.status || ALLOWED_NEXT[order.status].includes(opt)
                              return (
                                <SelectItem key={o.value} value={o.value} disabled={!selectable}>
                                  {o.label}
                                </SelectItem>
                              )
                            })}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="py-4 pr-5 pl-4 text-right align-top lg:pr-6">
                        <button
                          type="button"
                          onClick={() => setDetail(detail?._id === order._id ? null : order)}
                          aria-haspopup="dialog"
                          className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary transition-colors hover:text-primary/80"
                        >
                          Chi tiết
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination: real `pagination` envelope only. */}
        {meta && meta.total > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E5E7EB] px-5 py-4 sm:flex-row lg:px-6">
            <p className="text-[12px] text-gray-500">
              Hiển thị {firstItem}–{lastItem} trên {meta.total} đơn hàng
            </p>
            <Pagination meta={meta} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* ==================== ORDER DETAIL DRAWER — design's own right drawer geometry
          (admin-order-detail.html:345: aside fixed right-0 w-full sm:w-[580px]); zero navigation. */}
      <Sheet open={detail !== null} onOpenChange={(open) => { if (!open) setDetail(null) }}>
        <SheetContent side="right" className="w-full overflow-y-auto border-l border-[#E5E7EB] bg-white p-0 sm:max-w-[900px]">
          {detail && (
            <OrderDetailPanel
              order={detail}
              onNext={(s) => void changeStatus(detail._id, s)}
              onAskCancel={() => setCancelTarget(detail)}
              onMarkPaid={() => void markPaid(detail)}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* ==================== OPERATION NOTE (screen footnote; unsourced VAT/tax claims dropped) ==================== */}
      <p className="flex items-start gap-2 text-[12px] leading-relaxed text-gray-500">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden="true" />
        Trạng thái đơn chỉ chuyển theo quy trình Chờ xác nhận → Đang xử lý → Đang giao → Hoàn tất; hệ thống tự
        động chặn các bước nhảy cóc. Hủy đơn sẽ hoàn tồn kho và mã giảm giá.
      </p>

      {/* ============ CANCEL CONFIRM — decision #7 minimal confirm (TILE 02 header/description + footer
          from account/order-detail-page.tsx:279-368; reason/note fields dropped — admin endpoint is
          reason-free, validators/order.ts:25-28). role/focus trap/Escape = shadcn AlertDialog (Plan 2 a11y). */}
      <AlertDialog open={cancelTarget !== null} onOpenChange={(open) => { if (!open) setCancelTarget(null) }}>
        <AlertDialogContent className="border-destructive/40 sm:max-w-md">
          <AlertDialogHeader className="flex-row items-start gap-3.5 text-left">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
              <Ban className="size-5" />
            </span>
            <div className="flex-1 space-y-1.5">
              <AlertDialogTitle className="leading-snug">
                Hủy đơn hàng <span className="font-mono font-black text-primary">{cancelTarget ? orderCodeOf(cancelTarget) : ''}</span>?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs leading-relaxed">
                Đơn hàng đang ở trạng thái{' '}
                <span className="font-medium text-foreground">
                  {cancelTarget ? STATUS_TABS.find((t) => t.value === cancelTarget.status)?.label ?? '' : ''}
                </span>
                . Sau khi hủy, phôi in 3D sẽ giải phóng khỏi hàng chờ xưởng chế tác.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-2 border-t border-border/60 pt-3">
            <AlertDialogCancel className="min-h-11">Giữ đơn hàng</AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (cancelTarget) void changeStatus(cancelTarget._id, 'cancelled') }}
            >
              <Ban className="size-4" />
              Xác nhận hủy đơn
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
