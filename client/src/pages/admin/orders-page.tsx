import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Ban,
  Boxes,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Hourglass,
  Milestone,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  SearchX,
  Truck,
  User,
  Wallet,
} from 'lucide-react'
import { orderApi, statsApi } from '@/services'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { API_URL } from '@/services/apiClient'
import { getApiErrorInfo } from '@/lib/apiError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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

/** Detail drawer sections → right-side Sheet content (screen structure mapped 1:1, ledger). */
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
    <div className="space-y-6 p-4 text-sm sm:p-6">
      {/* 1. Drawer header: "Chi tiết đơn hàng" + copyable code + created-at + status chip (screen copy). */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-muted text-primary">
            <Receipt className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 pr-8">
              <SheetTitle className="text-sm font-bold text-foreground">Chi tiết đơn hàng</SheetTitle>
              <span className="truncate font-mono text-sm font-extrabold tracking-wide text-primary">{orderCodeOf(order)}</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={copyCode}
                aria-label="Sao chép mã đơn"
                title="Sao chép mã"
                className="size-8 text-muted-foreground hover:text-primary"
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">Tạo lúc: {formatDateTime(order.createdAt)} · Xưởng STORE 3D</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <OrderStatusBadge status={order.status} />
          {/* close X is provided natively by SheetContent (design's own drawer header). */}
        </div>
      </div>

      {/* 2. Timeline "Tiến trình chế tác & giao vận" — current-status position only (no history field, ledger). */}
      <section className="rounded-2xl border border-border bg-muted/30 p-4">
        <div className="mb-4 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground">
            <Milestone className="size-4 text-primary" />
            Tiến trình chế tác &amp; giao vận
          </span>
          <span className="text-[11px] font-medium text-muted-foreground">Quy trình 4 bước</span>
        </div>
        {order.status === 'cancelled' && (
          <p className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
            Đơn hàng đã hủy — quy trình dừng tại trạng thái Đã hủy, không còn bước chuyển tiếp.
          </p>
        )}
        <ol className="relative space-y-5 pl-6 before:absolute before:top-2 before:bottom-2 before:left-2.5 before:w-0.5 before:bg-border">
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
                      ? 'bg-primary text-primary-foreground ring-4 ring-primary/20'
                      : done
                        ? 'border border-primary/40 bg-primary/10 text-primary'
                        : 'border border-border bg-muted text-muted-foreground',
                  )}
                  aria-hidden
                >
                  <Icon className="size-3" />
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span className={cn('flex items-center gap-1.5 text-xs', active ? 'font-bold text-primary' : 'font-medium text-foreground')}>
                    {step.title}
                    {active && <span className="size-1.5 animate-pulse rounded-full bg-primary" />}
                  </span>
                  {done && <CheckCircle2 className="size-3.5 shrink-0 text-success" aria-label="Đã hoàn tất bước này" />}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{step.desc}</p>
              </li>
            )
          })}
        </ol>
        {/* No per-step timestamps: server has no status-history field (Order.ts:23-51) — ledger. */}
      </section>

      {/* 3. Items "Sản phẩm đặt chế tác (N)" — real OrderItem fields only (material chips/list-price omitted, ledger). */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground">
            <Boxes className="size-4 text-primary" />
            Sản phẩm đặt chế tác ({order.items.length})
          </h3>
          <span className="text-xs font-medium text-muted-foreground">{itemCount} sản phẩm</span>
        </div>
        <div className="space-y-3">
          {order.items.map((item) => (
            <div key={item._id} className="flex gap-3.5 rounded-2xl border border-border bg-card/50 p-3.5 transition-colors hover:border-primary/40">
              <div className="size-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                {item.image ? (
                  <img src={resolveImageUrl(item.image)} alt={item.name} loading="lazy" className="size-full object-cover" />
                ) : (
                  <div className="flex size-full items-center justify-center">
                    <Boxes className="size-5 text-muted-foreground" />
                  </div>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="line-clamp-2 text-xs font-bold leading-snug text-foreground">{item.name}</h4>
                  <span className="shrink-0 font-mono text-xs font-bold text-primary">{formatCurrency(item.price * item.quantity)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-border/60 pt-1 text-[11px]">
                  <span className="text-muted-foreground">Đơn giá: {formatCurrency(item.price)}</span>
                  <span className="font-mono font-semibold text-foreground">x{item.quantity}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Totals — server values only (subtotal/discount/shipping/total, contract §3/D#4). */}
        <div className="space-y-2 rounded-2xl border border-border bg-muted/30 p-3.5 text-xs">
          <div className="flex justify-between text-muted-foreground">
            <span>Tạm tính ({order.items.length} mô hình)</span>
            <span className="font-mono text-foreground">{formatCurrency(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Phí vận chuyển toàn quốc</span>
            <span className={cn('font-medium', order.shipping > 0 ? 'text-foreground' : 'text-success')}>
              {order.shipping > 0 ? formatCurrency(order.shipping) : '0₫ (Miễn phí)'}
            </span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span>Mã giảm giá</span>
                {order.coupon?.code && (
                  <span className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.2 font-mono text-[10px] text-primary">{order.coupon.code}</span>
                )}
              </span>
              <span className="font-mono font-medium text-primary">-{formatCurrency(order.discount)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-border pt-2">
            <span className="text-sm font-bold text-foreground">Tổng cộng đơn hàng</span>
            <span className="font-mono text-lg font-bold text-primary">{formatCurrency(order.total)}</span>
          </div>
          {/* Omitted: "Đã bao gồm VAT & bảo hiểm đóng gói xốp" (unsourced claim, ledger). */}
        </div>
      </section>

      {/* 4. "Thông tin người nhận" — real customer subdoc (Order.ts:26-31). */}
      <section className="rounded-2xl border border-border bg-muted/30 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground">
            <User className="size-4 text-primary" />
            Thông tin người nhận
          </h3>
          <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Khách hàng</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p className="text-[11px] text-muted-foreground">Họ và tên</p>
            <p className="mt-0.5 text-xs font-bold text-foreground">{order.customer.name}</p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Số điện thoại liên hệ</p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-primary">{order.customer.phone}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-[11px] text-muted-foreground">Email</p>
            <p className="mt-0.5 break-all text-xs text-foreground">{order.customer.email}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-[11px] text-muted-foreground">Địa chỉ nhận hàng</p>
            <p className="mt-0.5 text-xs leading-relaxed text-foreground">{order.customer.address}</p>
          </div>
        </div>
        {order.note && (
          <div className="mt-3 rounded-xl border border-border bg-muted/60 p-3">
            <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-primary">Ghi chú từ khách hàng:</p>
            <p className="text-xs italic leading-relaxed text-muted-foreground">{order.note}</p>
          </div>
        )}
      </section>

      {/* 5. "Thanh toán & Đối soát" — real payment subdoc; gateway/Zalo claims omitted (ledger). */}
      <section className="rounded-2xl border border-border bg-muted/30 p-4">
        <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground">
          <Wallet className="size-4 text-primary" />
          Thanh toán &amp; Đối soát
        </h3>
        <div className="space-y-2.5 rounded-xl border border-border bg-muted/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">Phương thức:</span>
            <Badge variant="outline" className="font-bold">{paymentMethodLabel(order.payment.method)}</Badge>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">Trạng thái thanh toán:</span>
            <PaymentStatusBadge status={order.payment.status} />
          </div>
          {order.payment.orderCode && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">Nội dung CK / Mã đối soát:</span>
              <span className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-xs font-bold text-primary">{order.payment.orderCode}</span>
            </div>
          )}
          {order.payment.status === 'unpaid' && (
            <div className="flex justify-end border-t border-border/60 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onMarkPaid}
                className="min-h-9 border-primary/30 bg-primary/10 text-xs font-medium text-primary hover:bg-primary/20 hover:text-primary"
              >
                <Check className="size-3.5" />
                Đánh dấu đã nhận tiền
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* 6. Action bar (screen sticky footer): next-step hint + designed actions (print omitted, ledger). */}
      <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4">
        {next && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>Quy trình xử lý tiếp theo:</span>
            <span className="flex items-center gap-1 font-medium text-primary">
              {next.hint}
              <ArrowRight className="size-3" />
            </span>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {cancellable && (
            <Button
              variant="outline"
              onClick={onAskCancel}
              className="min-h-11 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Ban className="size-4" />
              Hủy đơn
            </Button>
          )}
          {next && (
            <Button onClick={() => onNext(next.to)} className="min-h-11 flex-1">
              <CheckCircle2 className="size-4" />
              {next.primary}
            </Button>
          )}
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
      {/* Header: breadcrumb + H1 + real total badge + description (screen copy; mock "1.428 đơn" → real total). */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <nav className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label="Đường dẫn trang">
            <span>STORE 3D</span>
            <ChevronRight className="size-3" />
            <span>Bán hàng</span>
            <ChevronRight className="size-3" />
            <span className="text-foreground">Quản lý đơn hàng</span>
          </nav>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Quản lý đơn hàng</h1>
            <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
              {statsLoading ? '…' : totalCount} đơn
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi tiến độ, duyệt lệnh in 3D (FDM/Resin) và điều phối đối tác vận chuyển hỏa tốc toàn quốc
          </p>
        </div>
        {/* Real endpoint: `GET /admin/stats/export-excel` = the orders workbook (routes/stats.ts:14). */}
        <Button
          variant="outline"
          onClick={() => window.open(`${API_URL}/admin/stats/export-excel`, '_blank')}
          className="min-h-11 shrink-0"
        >
          <Download className="size-4 text-success" />
          Xuất Excel (.xlsx)
        </Button>
        {/* Omitted: "Nhập file đối soát" / "Tạo đơn ngoài xưởng" — no endpoints (ledger). */}
      </div>

      {/* 4 KPI cards (screen bento, labels/units verbatim; real counts only, sub-lines omitted — ledger). */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statsLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[92px] rounded-2xl bg-muted" />)
        ) : (
          <>
            <div className="rounded-2xl border border-border bg-card/50 p-4 transition-colors hover:border-warning/40">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Chờ xác nhận</span>
                <span className="flex size-8 items-center justify-center rounded-lg border border-warning/30 bg-warning/10 text-warning">
                  <Hourglass className="size-4" />
                </span>
              </div>
              <p className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-extrabold text-warning">{counts.pending ?? 0}</span>
                <span className="text-xs text-muted-foreground">đơn</span>
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card/50 p-4 transition-colors hover:border-primary/40">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Đang in &amp; Xử lý (SLA/FDM)</span>
                <span className="flex size-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                  <Printer className="size-4" />
                </span>
              </div>
              <p className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-extrabold text-primary">{counts.confirmed ?? 0}</span>
                <span className="text-xs text-muted-foreground">mẻ in</span>
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card/50 p-4 transition-colors hover:border-accent/40">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Đang giao hàng</span>
                <span className="flex size-8 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-accent">
                  <Truck className="size-4" />
                </span>
              </div>
              <p className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-extrabold text-accent">{counts.shipping ?? 0}</span>
                <span className="text-xs text-muted-foreground">kiện</span>
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card/50 p-4 transition-colors hover:border-success/40">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Hoàn tất trong tháng</span>
                <span className="flex size-8 items-center justify-center rounded-lg border border-success/30 bg-success/10 text-success">
                  <CheckCircle2 className="size-4" />
                </span>
              </div>
              <p className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-extrabold text-success">{completedMonth}</span>
                <span className="text-xs text-muted-foreground">đơn</span>
              </p>
            </div>
          </>
        )}
      </section>

      {/* ==================== MAIN PANEL: status tabs + filter bar + table ==================== */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card/50">
        {/* Screen tab-switcher row (labels verbatim; counts = real, ledger). */}
        <div className="border-b border-border px-4 pt-3 sm:px-6">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-3" role="group" aria-label="Lọc theo trạng thái">
            {STATUS_TABS.map((tab) => {
              const active = status === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => { setStatus(tab.value); setPage(1) }}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-t-lg border-t-2 px-3 text-xs font-semibold transition-colors',
                    active
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  )}
                >
                  {tab.label}
                  <span className={cn(
                    'rounded-full px-1.5 py-0.5 font-mono text-[10px]',
                    active ? 'bg-background text-primary' : 'bg-muted text-muted-foreground',
                  )}>
                    {statsLoading ? '…' : tabCount(tab.value)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Filter bar: search (`search` — customer name/phone/email + order id, listAll orderService.ts:435-450) +
            date range (`from`/`to` → createdAt) + reset. Payment-method select omitted (no query param, ledger). */}
        <div className="flex flex-col gap-2 border-b border-border bg-muted/30 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:min-w-[240px]">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="Tìm theo mã đơn, tên khách, SĐT..."
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              value={from}
              onChange={(e) => { setFrom(e.target.value); setPage(1) }}
              aria-label="Từ ngày đặt"
              className="w-[150px]"
            />
            <span className="text-xs text-muted-foreground">–</span>
            <Input
              type="date"
              value={to}
              onChange={(e) => { setTo(e.target.value); setPage(1) }}
              aria-label="Đến ngày đặt"
              className="w-[150px]"
            />
            {/* Screen's separate "Lọc" apply button omitted — filters apply on change (legacy behavior, ledger). */}
            <Button
              variant="outline"
              size="icon"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              aria-label="Đặt lại bộ lọc"
              title="Đặt lại bộ lọc"
              className="size-11 text-muted-foreground"
            >
              <RotateCcw className="size-4" />
            </Button>
          </div>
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
            <Table>
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead className="min-w-[130px] text-muted-foreground">Mã đơn &amp; giao vận</TableHead>
                  <TableHead className="text-muted-foreground">Khách hàng</TableHead>
                  <TableHead className="min-w-[200px] text-muted-foreground">Sản phẩm mô hình 3D</TableHead>
                  <TableHead className="text-muted-foreground">Ngày đặt</TableHead>
                  <TableHead className="text-muted-foreground">Tổng tiền</TableHead>
                  <TableHead className="text-muted-foreground">Thanh toán</TableHead>
                  <TableHead className="min-w-[160px] text-muted-foreground">Trạng thái &amp; chuyển bước</TableHead>
                  <TableHead className="text-right text-muted-foreground">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => {
                  const cancelled = order.status === 'cancelled'
                  return (
                    <TableRow key={order._id} className={cn('group border-border transition-colors duration-150 hover:bg-muted/40', cancelled && 'opacity-80 hover:opacity-100')}>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <button
                            type="button"
                            onClick={() => setDetail(detail?._id === order._id ? null : order)}
                            className={cn(
                              'font-mono text-sm font-bold tracking-wide transition-colors hover:text-primary',
                              cancelled ? 'text-muted-foreground line-through' : 'text-primary',
                            )}
                            aria-haspopup="dialog"
                            aria-label={`Xem chi tiết đơn hàng ${orderCodeOf(order)}`}
                          >
                            {orderCodeOf(order)}
                          </button>
                          {/* Omitted: shipping badges "Hỏa tốc 2H / Tiêu chuẩn" — no carrier field (ledger). */}
                          <span className="text-[11px] text-muted-foreground">{itemCount(order)} sản phẩm</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-bold text-foreground">{order.customer.name}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">{order.customer.phone}</div>
                        <div className="max-w-[160px] truncate text-[10px] text-muted-foreground">{order.customer.address}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="size-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                            {order.items[0]?.image ? (
                              <img src={resolveImageUrl(order.items[0].image)} alt={order.items[0].name} loading="lazy" className="size-full object-cover" />
                            ) : (
                              <div className="flex size-full items-center justify-center">
                                <Boxes className="size-4 text-muted-foreground" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="max-w-[180px] truncate text-xs font-medium leading-snug text-foreground">{order.items[0]?.name ?? '—'}</div>
                            <div className="text-[11px] font-medium text-muted-foreground">SL: {order.items[0]?.quantity ?? 0}{order.items.length > 1 ? ` · +${order.items.length - 1} sản phẩm khác` : ''}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs font-medium text-muted-foreground">
                        <div>{timeOf(order.createdAt)}</div>
                        <div className="font-mono text-[11px]">{formatDate(order.createdAt)}</div>
                      </TableCell>
                      <TableCell>
                        <span className="whitespace-nowrap font-mono text-sm font-bold text-primary">{formatCurrency(order.total)}</span>
                        <div className={cn('text-[10px]', order.discount > 0 ? 'text-primary' : order.shipping > 0 ? 'text-muted-foreground' : 'text-success')}>
                          {order.discount > 0
                            ? order.coupon?.code
                              ? `Đã áp ${order.coupon.code}`
                              : `Giảm ${formatCurrency(order.discount)}`
                            : order.shipping > 0
                              ? `Phí ship ${formatCurrency(order.shipping)}`
                              : 'Miễn phí ship'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <Badge variant="outline" className="font-semibold">{paymentMethodLabel(order.payment.method)}</Badge>
                          <PaymentStatusBadge status={order.payment.status} />
                        </div>
                      </TableCell>
                      <TableCell>
                        {/* Screen's per-row transition select; illegal steps disabled (mirrors server map);
                            "Hủy đơn" routes through the confirm dialog (decision #7). */}
                        <Select value={order.status} onValueChange={(v) => handleRowStatusChange(order, v)}>
                          <SelectTrigger size="sm" className="w-full min-h-11">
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
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDetail(detail?._id === order._id ? null : order)}
                          aria-haspopup="dialog"
                          aria-label="Xem chi tiết đơn hàng"
                          title="Xem chi tiết đơn hàng"
                          className={cn('size-11', detail?._id === order._id ? 'text-primary' : 'text-muted-foreground hover:text-primary')}
                        >
                          <Eye className="size-4" />
                        </Button>
                        {/* Omitted: "In phiếu giao & bill xưởng" (print) + "Xóa log hủy" (delete) — no endpoints (ledger). */}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination: real `pagination` envelope only (screen mock "1 - 8 / 1.428" → server values). */}
        {meta && meta.total > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-2 sm:flex-row sm:px-6">
            <p className="text-xs text-muted-foreground">
              Hiển thị <span className="font-mono font-bold text-foreground">{firstItem} – {lastItem}</span> trong tổng số{' '}
              <span className="font-mono font-bold text-primary">{meta.total}</span> đơn hàng
            </p>
            <Pagination meta={meta} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* ==================== ORDER DETAIL DRAWER — design's own right drawer geometry
          (admin-order-detail.html:345: aside fixed right-0 w-full sm:w-[580px]); zero navigation. */}
      <Sheet open={detail !== null} onOpenChange={(open) => { if (!open) setDetail(null) }}>
        <SheetContent side="right" className="w-full overflow-y-auto border-l border-primary/25 bg-card p-0 sm:max-w-[580px]">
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

      {/* ==================== OPERATION RULE CALLOUT (screen banner; VAT/tax/bot claims dropped — ledger) ==================== */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-muted/30 p-4">
        <div className="absolute top-0 bottom-0 left-0 w-1 bg-primary" aria-hidden />
        <div className="flex items-start gap-3.5 pl-2">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
            <CheckCircle2 className="size-4" />
          </span>
          <div className="text-xs">
            <div className="font-bold text-primary">Lưu ý vận hành &amp; Quy tắc bảo toàn trạng thái xưởng in 3D</div>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              Trạng thái đơn hàng chỉ được chuyển theo quy trình chuẩn (
              <span className="font-semibold text-warning">Chờ xác nhận</span> ➔{' '}
              <span className="font-semibold text-primary">Đang xử lý &amp; in</span> ➔{' '}
              <span className="font-semibold text-accent">Đang giao</span> ➔{' '}
              <span className="font-semibold text-success">Hoàn tất</span>
              ). Hệ thống tự động chặn các bước nhảy cóc trạng thái.
            </p>
          </div>
        </div>
      </div>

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
