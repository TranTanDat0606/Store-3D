import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ArrowRight, Box, Calendar, DollarSign, Download, Eye, RefreshCw, ShoppingCart, Users, type LucideIcon } from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { statsApi, orderApi } from '@/services'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { OrderStatusBadge } from '@/components/order/order-status-badge'
import { formatCurrency, cn, resolveImageUrl } from '@/lib'
import { API_URL } from '@/services/apiClient'
import type { BestSellingProduct, Order, OrdersByStatus, RevenuePeriod, RevenuePoint, StatsOverview } from '@/types'

/**
 * PLAN 6 T2 — honest-omit ledger for `.stitch/designs/admin-dashboard.html`
 * (plan decision #3 · survey §1.1/§6.1; server contract = `server/src/routes/stats.ts`).
 *
 * Every screen slot without a real data source is omitted here, none rendered:
 * - **"Cập nhật lúc: 15:42" + "THỜI GIAN THỰC" badge** — fabricated static clock
 *   (survey §6.1 "Cập nhật lúc 15:42 = NO data source → omit"; survey §1.1 structure
 *   starts at "H1 + period dropdown + Xuất Excel + refresh", no badge row) → omitted.
 * - **KPI trend rows** ("+18.4%", "Mục tiêu đạt 92%", "+12.1% so với tháng trước",
 *   "+28 mẫu mới", "+24.6% khách quay lại") — no delta/target/returning-customer
 *   endpoints (`/admin/stats/*` return absolute values only) → omitted.
 * - **Header period "30 ngày gần nhất" + custom range** — `revenue-period?period`
 *   supports day|week|month|year ONLY (statsController.ts:21-23, default month) →
 *   supported granularity rendered instead (Select below) + JSDoc at site.
 * - **Chart toggle "Doanh thu"/"Số lượng in"** — "Số lượng in" has no stats source
 *   (decision #3: print-volume = omit; no such endpoint in routes/stats.ts) → a
 *   single-option toggle would be dead UI → whole group omitted (site JSDoc below).
 * - **Print/printer telemetry**: sidebar-style "18/20 máy", "Công suất 90%", and
 *   Top-5 footer "Tổng lượng in tháng: 2.840 giờ máy" / "Hiệu suất 94.2%" — no
 *   metrics endpoint → omitted (site JSDoc below).
 * - **Donut completion rate** ("Tỷ lệ hoàn thành 48%", legend "(48%)") — ratio
 *   derived beyond decision #4 (endpoint values only) → counts rendered only;
 *   center shows the endpoint count for `completed` (site JSDoc below).
 * - **Donut legend "Đang in 3D / Xử lý"** — server status enum has NO printing state
 *   (5 states only, survey §1.6 / `updateOrderStatusSchema`) → server labels via
 *   STATUS_LABELS.
 * - **Design KPI labels "Sản phẩm đang bán" (active-only) / "Khách hàng mới" (new)** —
 *   `overview.totalProducts`/`totalCustomers` are TOTALS (statsService.ts:29-30
 *   `Product.countDocuments()` / `User.countDocuments({role: Customer})`) → honest
 *   labels "Tổng sản phẩm"/"Khách hàng" (site JSDoc below).
 * - **Recent-orders numeric pager** (mock "1.428 đơn · trang 1…286") — no backing;
 *   count line uses real `pagination.total`; full pagination lives on the orders
 *   screen (`orderQuerySchema` page/limit≤100, survey §1.5) → pager omitted.
 * - **Order codes "#ST3D-1028"** — server has no `orderNumber` field (survey §1.5) →
 *   keep the legacy id-derived code (site JSDoc below).
 * - **Payment chips "VNPAY"/"COD"/"VietQR"/"Chuyển khoản"** — `PaymentMethod` enum is
 *   cash|bank-transfer only (client types/index.ts:79) → server-supported labels only.
 * - **"Báo cáo kho →"**, footer telemetry ("Hà Nội DC-01", "18ms"), "Tài liệu API",
 *   "Trung tâm bảo mật" — no routes/backing → omitted (no dead UI).
 * - **Legacy cards "Đơn chờ xác nhận"/"Đơn hoàn thành"** are not on the approved
 *   screen → not rendered; the same `overview` fetch is kept and the same counts are
 *   visible in the status donut legend.
 * - **Sidebar persona/version/telemetry rows** (survey §1 shell note): verified absent
 *   from `layouts/admin-layout.tsx` (brand + nav + logout + real `user.fullname` only).
 */

/** Donut segment hues mapped 1:1 to the screen palette (gold/blue/amber/emerald/rose) with design tokens only (C2/C7, tokens-only). */
const STATUS_COLORS: Record<string, string> = {
  pending: 'var(--warning)',
  confirmed: 'var(--primary)',
  shipping: 'var(--accent)',
  completed: 'var(--success)',
  cancelled: 'var(--destructive)',
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
}

/**
 * Period switch = `GET /admin/stats/revenue-period?period=day|week|month|year`
 * (server `statsController.ts:21-23` — the ONLY supported granularities).
 * The screen's custom "30 ngày gần nhất" range is NOT supported by that endpoint →
 * supported granularity rendered (plan decision #10 + decision #3).
 */
const PERIOD_LABELS: Record<RevenuePeriod, string> = {
  day: 'Hôm nay',
  week: 'Tuần này',
  month: 'Tháng này',
  year: 'Năm nay',
}

export default function AdminDashboardPage() {
  useDocumentTitle('Bảng điều khiển')
  const [stats, setStats] = useState<StatsOverview | null>(null)
  const [revenue, setRevenue] = useState<RevenuePoint[]>([])
  const [byStatus, setByStatus] = useState<OrdersByStatus[]>([])
  const [bestSelling, setBestSelling] = useState<BestSellingProduct[]>([])
  const [recentOrders, setRecentOrders] = useState<Order[]>([])
  /** Real `pagination.total` of `GET /orders/admin?limit=5` for the screen's "Hiển thị … / N đơn" line. */
  const [recentTotal, setRecentTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState<RevenuePeriod>('month')
  const [periodRevenue, setPeriodRevenue] = useState<number | null>(null)
  const [periodOrders, setPeriodOrders] = useState<number>(0)
  /** Re-runs the SAME initial requests for the screen's "Làm mới" button (no param changes). */
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void Promise.all([
      statsApi.overview(),
      statsApi.revenue(30),
      statsApi.ordersByStatus(),
      statsApi.bestSelling(5),
      orderApi.adminList({ limit: 5 }),
    ])
      .then(([ov, rev, statuses, best, orders]) => {
        if (cancelled) return
        setStats(ov)
        setRevenue(rev)
        setByStatus(statuses)
        setBestSelling(best)
        setRecentOrders(orders.data)
        setRecentTotal(orders.pagination.total)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  useEffect(() => {
    void statsApi.revenuePeriod(period).then((r) => {
      setPeriodRevenue(r?.revenue ?? null)
      setPeriodOrders(r?.orders ?? [])
    }).catch(() => {})
  }, [period])

  // Chart granularity = whatever `GET /admin/stats/revenue?days=30` returns (daily points); labels restyled to the screen's DD/MM axis.
  const chartData = useMemo(
    () => revenue.map((r) => ({ ...r, date: `${r.date.slice(8)}/${r.date.slice(5, 7)}` })),
    [revenue]
  )

  /**
   * The server ZERO-FILLS the series (`server/src/services/statsService.ts:84-96`), so with
   * 0 paid orders every point is 0 → render the screen's honest empty state instead of a
   * flat all-zero chart (empty-orders path, decision #3).
   */
  const hasRevenueData = revenue.some((point) => point.revenue > 0)
  /**
   * Axis unit scales to the REAL series: the screen's caption "(1.000.000 ₫)" + "tr" ticks hold
   * only when the daily max reaches ≥5 triệu (below that the rounded "tr" ticks collapse to
   * duplicate labels); smaller series get "1.000 ₫" + "k" ticks (formatting only — no values
   * touched, decision #4).
   */
  const axisInMillions = revenue.some((point) => point.revenue >= 5_000_000)
  const chartUnit = !hasRevenueData ? null : axisInMillions ? '1.000.000' : '1.000'
  /** Real `orders-by-status` count for the donut center (NO client-side ratio — decision #4). */
  const completedCount = byStatus.find((s) => s.status === 'completed')?.count

  const handleExportExcel = () => {
    window.open(`${API_URL}/admin/stats/export-excel`, '_blank')
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl bg-muted" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 rounded-2xl bg-muted" />
          <Skeleton className="h-80 rounded-2xl bg-muted" />
        </div>
      </div>
    )
  }

  const statCards: {
    label: string
    value: string
    unit: string
    icon: LucideIcon
    iconClass: string
  }[] = [
    // Honest labels: `overview.totalOrders` = ALL orders (statsService.ts:28) / `totalProducts` = ALL products (statsService.ts:29) / `totalCustomers` = all customers (statsService.ts:30) — see ledger (design's "Sản phẩm đang bán"/"Khách hàng mới" claim active-only/new counts that no endpoint returns).
    { label: 'Tổng đơn hàng', value: String(stats?.totalOrders ?? 0), unit: 'đơn', icon: ShoppingCart, iconClass: 'border-accent/30 bg-accent/10 text-accent' },
    { label: 'Tổng sản phẩm', value: String(stats?.totalProducts ?? 0), unit: 'mẫu 3D', icon: Box, iconClass: 'border-border bg-secondary text-foreground' },
    { label: 'Khách hàng', value: String(stats?.totalCustomers ?? 0), unit: 'thành viên', icon: Users, iconClass: 'border-success/30 bg-success/10 text-success' },
  ]

  return (
    <div className="space-y-6">
      {/* Screen header: H1 + period switch + Xuất Excel + refresh (survey §1.1; badge/timestamp row omitted → ledger). */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Bảng điều khiển kinh doanh &amp; vận hành
        </h1>
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period switch → `GET /admin/stats/revenue-period?period=day|week|month|year` (statsController.ts:21-23). Custom "30 ngày gần nhất" unsupported → supported granularity only (ledger). */}
          <Select value={period} onValueChange={(v) => setPeriod(v as RevenuePeriod)}>
            <SelectTrigger size="sm" className="min-h-11 gap-2 rounded-lg border-border bg-card text-xs text-foreground">
              <Calendar className="size-3.5 text-primary" />
              <SelectValue placeholder="Chọn kỳ" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PERIOD_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {/* Real endpoint: `GET /admin/stats/export-excel` (routes/stats.ts:14). */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            className="min-h-11 border-primary/60 text-xs text-primary hover:bg-primary/10 hover:text-primary"
          >
            <Download className="size-3.5" />
            Xuất Excel
          </Button>
          {/* Screen refresh: re-runs the same 5 requests (no params changed). */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadKey((k) => k + 1)}
            className="min-h-11 min-w-11"
            aria-label="Làm mới dữ liệu"
            title="Làm mới"
          >
            <RefreshCw className="size-4" />
          </Button>
        </div>
      </div>

      {/* ==================== KPI CARDS (screen: 4 stat cards) ==================== */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1 — Doanh thu: period-driven `GET /admin/stats/revenue-period?period=…` (legacy fetch logic preserved; design's fixed "Doanh thu 30 ngày" granularity unsupported → ledger). */}
        <Card className="border-border bg-card/50 py-0 transition-colors hover:border-primary/40">
          <CardContent className="flex flex-col justify-between gap-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-muted-foreground">Doanh thu</span>
              <span className="flex size-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                <DollarSign className="size-4" />
              </span>
            </div>
            <div>
              <p className="mb-2 text-2xl font-bold tracking-tight text-foreground">
                {periodRevenue == null
                  ? <Skeleton className="h-7 w-28 bg-muted" />
                  : formatCurrency(periodRevenue)}
              </p>
              {/* Legacy sub-line preserved (both values = real endpoint fields: revenue-period.orders + overview.totalRevenue). Design trend rows (+18.4% / "Mục tiêu đạt 92%") omitted → ledger. */}
              <p className="border-t border-border pt-2 text-[11px] text-muted-foreground">
                {periodOrders} đơn trong kỳ · Tổng cộng: {formatCurrency(stats?.totalRevenue ?? 0)}
              </p>
            </div>
          </CardContent>
        </Card>
        {statCards.map((card) => (
          <Card key={card.label} className="border-border bg-card/50 py-0 transition-colors hover:border-primary/40">
            <CardContent className="flex flex-col justify-between gap-3 p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                <span className={cn('flex size-9 items-center justify-center rounded-xl border', card.iconClass)}>
                  <card.icon className="size-4" />
                </span>
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight text-foreground">
                  {card.value}{' '}
                  <span className="text-sm font-normal text-muted-foreground">{card.unit}</span>
                </p>
                {/* Design's trend footer rows (+12.1% / +28 mẫu / +24.6%) have no endpoint → omitted (ledger). */}
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      {/* ==================== REVENUE CHART + STATUS DONUT (screen: 8/4 cols) ==================== */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-8">
          <CardHeader>
            <CardTitle className="text-base text-foreground">Biểu đồ tăng trưởng doanh thu</CardTitle>
            <CardDescription className="text-xs">
              {/* Unit suffix = real axis scale (see `chartUnit` above); drops when there is no chart. */}
              Thống kê dữ liệu chu kỳ 30 ngày gần nhất{chartUnit ? ` (${chartUnit} ₫)` : ''}
            </CardDescription>
            {/* Omitted: screen toggle "Doanh thu / Số lượng in" — "Số lượng in" has no stats source (decision #3, no endpoint in routes/stats.ts) and a 1-option toggle is dead UI → group omitted. */}
          </CardHeader>
          <CardContent>
            {hasRevenueData ? (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v: number) => (axisInMillions ? `${Math.round(v / 1_000_000)} tr` : `${Math.round(v / 1_000)}k`)} />
                  <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--popover-foreground)' }} formatter={(v) => formatCurrency(Number(v))} />
                  <Area type="monotone" dataKey="revenue" stroke="var(--primary)" strokeWidth={2} fill="url(#rev)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
                Chưa có doanh thu trong 30 ngày qua
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-4">
          <CardHeader>
            <CardAction>
              <span className="text-xs text-muted-foreground">{stats?.totalOrders ?? 0} đơn</span>
            </CardAction>
            <CardTitle className="text-base text-foreground">Trạng thái đơn hàng</CardTitle>
            <CardDescription className="text-xs">Phân bổ tỷ lệ quy trình in &amp; giao nhận</CardDescription>
          </CardHeader>
          <CardContent>
            {byStatus.length === 0 ? (
              <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
                Chưa có đơn hàng
              </div>
            ) : (
              <>
                <div className="relative my-2 flex items-center justify-center">
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={byStatus} dataKey="count" nameKey="status" innerRadius={54} outerRadius={80} paddingAngle={3} stroke="none">
                        {byStatus.map((s) => (
                          <Cell key={s.status} fill={STATUS_COLORS[s.status] ?? 'var(--muted-foreground)'} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--popover-foreground)' }} formatter={(v, n) => [`${v} đơn`, STATUS_LABELS[String(n)] ?? String(n)]} />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Center = real `completed` count (endpoint value). Screen's "Tỷ lệ hoàn thành 48%" % omitted → client ratio outside decision #4 (ledger). */}
                  {completedCount !== undefined && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-[11px] text-muted-foreground">Hoàn thành</span>
                      <span className="text-xl font-bold text-foreground">{completedCount}</span>
                    </div>
                  )}
                </div>
                {/* Legend = endpoint counts only; screen's "(48%)" percentages omitted → decision #4 (ledger). */}
                <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3 text-xs">
                  {byStatus.map((s) => (
                    <div key={s.status} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span className="size-2.5 rounded-sm" style={{ background: STATUS_COLORS[s.status] ?? 'var(--muted-foreground)' }} />
                        {STATUS_LABELS[s.status] ?? s.status}
                      </span>
                      <span className="font-semibold text-foreground">{s.count}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* ==================== TOP 5 + RECENT ORDERS (screen: 5/7 cols) ==================== */}
      {/* min-w-0: grid auto-minimum is min-content; without it the recent-orders table (nowrap cells) stretches the grid past the viewport @375/390 (T1 root-cause fix, kept). */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base text-foreground">Top 5 sản phẩm bán chạy</CardTitle>
            <CardDescription className="text-xs">Xếp hạng theo sản lượng in &amp; giao</CardDescription>
            {/* Omitted: "Báo cáo kho →" — no inventory-report route exists → dead UI (ledger). */}
          </CardHeader>
          <CardContent>
            {bestSelling.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Chưa có dữ liệu</p>
            ) : (
              <div className="flex flex-col gap-3.5">
                {bestSelling.map((p, i) => (
                  <div key={p._id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/50 p-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-bold',
                        i === 0 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground',
                      )}>
                        {i + 1}
                      </span>
                      <img src={resolveImageUrl(p.image)} alt="" className="size-10 shrink-0 rounded-lg border border-border object-cover" />
                      <div className="flex min-w-0 flex-col">
                        <Link to="/admin/san-pham" className="line-clamp-1 text-xs font-bold text-foreground hover:text-primary">
                          {p.name}
                        </Link>
                        <span className="text-[11px] text-muted-foreground">Doanh thu: {formatCurrency(p.revenue)}</span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="block text-xs font-bold text-primary">{p.totalSold}</span>
                      <span className="block text-[10px] text-muted-foreground">đã bán</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {/* Omitted footer: "Tổng lượng in tháng: 2.840 giờ máy" / "Hiệu suất 94.2%" — print/printer telemetry with no stats source (decision #3, ledger). */}
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-7">
          <CardHeader>
            <CardAction>
              <Link to="/admin/don-hang" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                Xem tất cả đơn hàng
                <ArrowRight className="size-3" />
              </Link>
            </CardAction>
            <CardTitle className="text-base text-foreground">Đơn hàng mới nhất</CardTitle>
            <CardDescription className="text-xs">Danh sách giao dịch trực tuyến vừa phát sinh</CardDescription>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Chưa có đơn hàng</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] text-muted-foreground">
                      <th scope="col" className="pb-2.5 font-medium">Mã đơn</th>
                      <th scope="col" className="pb-2.5 font-medium">Khách hàng</th>
                      <th scope="col" className="pb-2.5 font-medium">Sản phẩm</th>
                      <th scope="col" className="pb-2.5 font-medium">Tổng tiền</th>
                      <th scope="col" className="pb-2.5 font-medium">Hình thức</th>
                      <th scope="col" className="pb-2.5 font-medium">Trạng thái</th>
                      <th scope="col" className="pb-2.5 text-right font-medium">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentOrders.map((order) => (
                      <tr key={order._id} className="transition-colors hover:bg-muted/40">
                        {/* Screen shows "#ST3D-…" codes; server has NO orderNumber field (survey §1.5) → legacy id-derived code preserved. */}
                        <td className="py-3 font-semibold text-primary">#{order._id.slice(-8).toUpperCase()}</td>
                        <td className="py-3">
                          <div className="font-semibold text-foreground">{order.customer.name}</div>
                          {/* Screen subtitle = city; server `customer` has no city field (types/index.ts:98-103) → real address (loaded-page value), truncated. */}
                          {order.customer.address && (
                            <div className="line-clamp-1 text-[10px] text-muted-foreground" title={order.customer.address}>
                              {order.customer.address}
                            </div>
                          )}
                        </td>
                        <td className="max-w-[150px] truncate py-3 text-muted-foreground" title={order.items[0]?.name}>
                          {order.items[0]?.name}
                          {order.items.length > 1 && <span className="text-foreground"> +{order.items.length - 1}</span>}
                        </td>
                        <td className="py-3 font-semibold text-foreground">{formatCurrency(order.total)}</td>
                        <td className="py-3">
                          {/* PaymentMethod enum = cash|bank-transfer only (types/index.ts:79); screen chips VietQR/VNPAY/… → server-supported labels per the existing design-copy helper (account-chips.tsx:69-71). */}
                          <span className="rounded border border-border bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            {order.payment.method === 'cash' ? 'COD' : 'VietQR'}
                          </span>
                        </td>
                        <td className="py-3">
                          <OrderStatusBadge status={order.status} />
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            to="/admin/don-hang"
                            title="Xem chi tiết"
                            aria-label="Xem chi tiết đơn hàng"
                            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                          >
                            <Eye className="size-4" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-2 flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
              <span>Hiển thị {recentOrders.length} / {recentTotal} đơn</span>
              {/* Pager omitted: screen's "1.428 · trang 1…286" is mock-only; count = real `pagination.total`, full pagination lives on the orders screen (`orderQuerySchema` page/limit, survey §1.5) → ledger. */}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
