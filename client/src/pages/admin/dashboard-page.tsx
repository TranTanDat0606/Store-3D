import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  ArrowRight,
  Download,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { statsApi, orderApi } from '@/services'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { OrderStatusBadge } from '@/components/order/order-status-badge'
import { formatCurrency, formatDate, resolveImageUrl } from '@/lib'
import { API_URL } from '@/services/apiClient'
import type { BestSellingProduct, Order, OrdersByStatus, RevenuePeriod, RevenuePoint, StatsOverview } from '@/types'

/**
 * Admin dashboard rebuilt to the Figma frame `36:14575 — 3D RUBY — Tổng quan`.
 *
 * Layout: page header + period switch, four KPI cards, revenue bar chart (8) +
 * order-status panel (4), then the full-width recent-orders table. The Top-5
 * card that used to share a row with the order table is kept underneath the
 * table so its real data stays reachable.
 *
 * Every data source is unchanged (`/admin/stats/*`, `/admin/stats/export-excel`,
 * `/orders/admin`). Screen slots that have no endpoint stay omitted, exactly as
 * documented in the previous honest-omit ledger:
 * - trend deltas/targets ("+18.4%", "Mục tiêu 92%") — no delta endpoints;
 * - print/printer telemetry ("18/20 máy", "giờ máy") — no metrics endpoint;
 * - chart toggle "Số lượng in" — no print-volume endpoint;
 * - fake pager numbers — real `pagination.total` shown instead;
 * - payment chips (VNPAY/COD/…) — enum is cash|bank-transfer only.
 *
 * The Figma mock shows a fixed "26/10 – 01/11/2026" range; the only supported
 * granularities are day|week|month|year (`statsController.ts:21-23`), so the
 * period switch renders those values instead of inventing a custom range.
 */

/** Status hues for the legend dots + bars (Figma uses red/amber/blue/green). */
const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  confirmed: '#dc2626',
  shipping: '#3b82f6',
  completed: '#16a34a',
  cancelled: '#9ca3af',
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
}

const PERIOD_LABELS: Record<RevenuePeriod, string> = {
  day: 'Hôm nay',
  week: 'Tuần này',
  month: 'Tháng này',
  year: 'Năm nay',
}

/** Ring geometry — r=44, circumference = 2πr. */
const RING_RADIUS = 44
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

export default function AdminDashboardPage() {
  useDocumentTitle('Tổng quan')
  const [stats, setStats] = useState<StatsOverview | null>(null)
  const [revenue, setRevenue] = useState<RevenuePoint[]>([])
  const [byStatus, setByStatus] = useState<OrdersByStatus[]>([])
  const [bestSelling, setBestSelling] = useState<BestSellingProduct[]>([])
  const [recentOrders, setRecentOrders] = useState<Order[]>([])
  /** Real `pagination.total` of `GET /orders/admin?limit=6`. */
  const [recentTotal, setRecentTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState<RevenuePeriod>('month')
  const [periodRevenue, setPeriodRevenue] = useState<number | null>(null)
  const [periodOrders, setPeriodOrders] = useState<number>(0)
  /** Re-runs the SAME initial requests for the header refresh button. */
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void Promise.all([
      statsApi.overview(),
      statsApi.revenue(30),
      statsApi.ordersByStatus(),
      statsApi.bestSelling(5),
      orderApi.adminList({ limit: 6 }),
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
    void statsApi
      .revenuePeriod(period)
      .then((r) => {
        setPeriodRevenue(r?.revenue ?? null)
        setPeriodOrders(r?.orders ?? [])
      })
      .catch(() => {})
  }, [period])

  // Chart granularity = whatever `GET /admin/stats/revenue?days=30` returns (daily points); labels restyled to the screen's DD/MM axis.
  const chartData = useMemo(
    () => revenue.map((r) => ({ ...r, date: `${r.date.slice(8)}/${r.date.slice(5, 7)}` })),
    [revenue],
  )

  /** Server zero-fills the series, so an all-zero month means "no paid orders yet". */
  const hasRevenueData = revenue.some((point) => point.revenue > 0)
  const axisInMillions = revenue.some((point) => point.revenue >= 5_000_000)

  const statusTotal = byStatus.reduce((sum, s) => sum + s.count, 0)
  const completedCount = byStatus.find((s) => s.status === 'completed')?.count ?? 0
  const completedShare = statusTotal > 0 ? completedCount / statusTotal : 0
  const maxStatusCount = byStatus.reduce((max, s) => Math.max(max, s.count), 0)

  const totalOrders = stats?.totalOrders ?? 0
  const totalRevenue = stats?.totalRevenue ?? 0
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0

  const handleExportExcel = () => {
    window.open(`${API_URL}/admin/stats/export-excel`, '_blank')
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-8 w-64 rounded bg-[#E5E7EB]" />
          <Skeleton className="h-4 w-80 rounded bg-[#E5E7EB]" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[136px] rounded-xl bg-[#E5E7EB]" />
          ))}
        </div>
        <div className="grid gap-5 xl:grid-cols-12">
          <Skeleton className="h-[420px] rounded-xl bg-[#E5E7EB] xl:col-span-8" />
          <Skeleton className="h-[420px] rounded-xl bg-[#E5E7EB] xl:col-span-4" />
        </div>
      </div>
    )
  }

  const kpis: {
    label: string
    value: string
    note: string
    icon: LucideIcon
  }[] = [
    {
      label: 'Doanh số',
      value: formatCurrency(periodRevenue ?? 0),
      note: `${periodOrders.toLocaleString('vi-VN')} đơn trong kỳ`,
      icon: Wallet,
    },
    {
      label: 'Tổng đơn hàng',
      value: totalOrders.toLocaleString('vi-VN'),
      note: `${(stats?.pendingOrders ?? 0).toLocaleString('vi-VN')} đơn chờ xác nhận`,
      icon: ShoppingCart,
    },
    {
      label: 'Khách hàng',
      value: (stats?.totalCustomers ?? 0).toLocaleString('vi-VN'),
      note: 'Tài khoản khách hàng đã đăng ký',
      icon: Users,
    },
    {
      label: 'Giá trị đơn trung bình',
      value: formatCurrency(Math.round(averageOrderValue)),
      note: `Doanh số / ${totalOrders.toLocaleString('vi-VN')} đơn hàng`,
      icon: TrendingUp,
    },
  ]

  return (
    <div className="space-y-6">
      {/* ==================== PAGE HEADER ==================== */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-[#111827] lg:text-[30px]">
            Tổng quan cửa hàng
          </h1>
          <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">
            Chào mừng trở lại! Cùng nhìn lại hoạt động của 3D RUBY.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Only day|week|month|year are supported by `revenue-period` (statsController.ts:21-23). */}
          <Select value={period} onValueChange={(v) => setPeriod(v as RevenuePeriod)}>
            <SelectTrigger
              className="h-10 min-w-[186px] rounded-lg border-[#E5E7EB] bg-white text-[13px] font-medium text-[#111827] shadow-none"
              aria-label="Chọn kỳ báo cáo"
            >
              <SelectValue placeholder="Chọn kỳ" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PERIOD_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Real endpoint: `GET /admin/stats/export-excel` (routes/stats.ts:14). */}
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex size-10 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
            aria-label="Xuất Excel"
            title="Xuất Excel"
          >
            <Download className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="inline-flex size-10 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
            aria-label="Làm mới dữ liệu"
            title="Làm mới"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ==================== KPI CARDS ==================== */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-[#E5E7EB] bg-white p-4 transition-colors hover:border-[#D1D5DB] sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="text-[12px] leading-5 font-medium text-[#6B7280]">{kpi.label}</span>
              <kpi.icon className="size-[18px] shrink-0 text-[#DC2626]" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[21px] leading-none font-bold tracking-tight text-[#111827] tabular-nums sm:text-[26px]">
              {kpi.value}
            </p>
            <p className="mt-4 border-t border-[#E5E7EB] pt-3 text-[11px] leading-4 text-[#6B7280] sm:text-[11.5px]">
              {kpi.note}
            </p>
          </div>
        ))}
      </section>

      {/* ==================== REVENUE CHART + STATUS PANEL ==================== */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="min-w-0 rounded-xl border border-[#E5E7EB] bg-white p-5 lg:p-6 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] leading-6 font-bold text-[#111827]">Doanh số theo ngày</h2>
              <p className="mt-1 text-[12px] leading-4 text-[#6B7280]">
                Tổng giá trị đơn đã thanh toán · 30 ngày gần nhất
              </p>
            </div>
            {/* Figma legend chip; the design's "Số lượng in" toggle has no endpoint → omitted. */}
            {hasRevenueData && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6B7280]">
                <span className="size-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
                Doanh số
              </span>
            )}
          </div>

          <div className="mt-4">
            {hasRevenueData ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData} barCategoryGap="28%">
                  <CartesianGrid vertical={false} stroke="#EEF0F2" />
                  <XAxis
                    dataKey="date"
                    stroke="#9CA3AF"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    stroke="#9CA3AF"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    width={52}
                    tickFormatter={(v: number) =>
                      axisInMillions ? `${Math.round(v / 1_000_000)}tr` : `${Math.round(v / 1_000)}k`
                    }
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(220, 38, 38, 0.06)' }}
                    contentStyle={{
                      background: '#ffffff',
                      border: '1px solid #E5E7EB',
                      borderRadius: 8,
                      color: '#111827',
                      fontSize: 12,
                    }}
                    formatter={(v) => [formatCurrency(Number(v)), 'Doanh số']}
                  />
                  <Bar dataKey="revenue" radius={[3, 3, 0, 0]}>
                    {chartData.map((_, index) => (
                      <Cell
                        key={index}
                        fill={index === chartData.length - 1 ? '#DC2626' : '#FCA5A5'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-sm text-gray-500">
                Chưa có doanh thu trong 30 ngày qua
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-[#E5E7EB] bg-white p-5 lg:p-6 xl:col-span-4">
          <h2 className="text-[17px] leading-6 font-bold text-[#111827]">Trạng thái đơn hàng</h2>

          {statusTotal === 0 ? (
            <div className="flex h-[300px] items-center justify-center text-sm text-gray-500">
              Chưa có đơn hàng
            </div>
          ) : (
            <>
              {/* Mobile summary row — Figma mobile hides the ring, keeps the total at right */}
              <div className="mt-5 flex items-center justify-between gap-4 sm:hidden">
                <div className="min-w-0">
                  <p className="text-[14px] leading-5 font-bold text-[#111827]">Tổng đơn trong kỳ</p>
                  <p className="mt-0.5 text-[12px] leading-4 text-[#6B7280]">
                    {completedCount.toLocaleString('vi-VN')} đơn đã hoàn thành
                  </p>
                </div>
                <span className="text-[24px] leading-none font-bold text-[#111827] tabular-nums">
                  {statusTotal}
                </span>
              </div>

              <div className="mt-6 hidden items-center gap-5 sm:flex">
                <div className="relative size-[104px] shrink-0">
                  <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
                    <circle cx="50" cy="50" r={RING_RADIUS} fill="none" stroke="#E5E7EB" strokeWidth="7" />
                    <circle
                      cx="50"
                      cy="50"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="#DC2626"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={`${completedShare * RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[26px] font-bold text-[#111827] tabular-nums">
                    {statusTotal}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] leading-5 font-bold text-[#111827]">Tổng đơn trong kỳ</p>
                  <p className="mt-1 text-[12px] leading-4 text-[#6B7280]">
                    {completedCount.toLocaleString('vi-VN')} đơn đã hoàn thành
                  </p>
                </div>
              </div>

              <ul className="mt-5 space-y-4 sm:mt-7">
                {byStatus.map((status) => {
                  const color = STATUS_COLORS[status.status] ?? '#9CA3AF'
                  const width = maxStatusCount > 0 ? (status.count / maxStatusCount) * 100 : 0
                  return (
                    <li key={status.status} className="flex items-center gap-3 text-[12.5px]">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: color }}
                        aria-hidden="true"
                      />
                      <span className="flex-1 truncate text-[#4B5563]">
                        {STATUS_LABELS[status.status] ?? status.status}
                      </span>
                      <span className="w-6 shrink-0 text-right font-semibold text-[#111827] tabular-nums">
                        {status.count}
                      </span>
                      <span className="hidden w-10 shrink-0 sm:block" aria-hidden="true">
                        <span className="block h-[3px] w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                          <span
                            className="block h-full rounded-full"
                            style={{ width: `${width}%`, background: color }}
                          />
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      </section>

      {/* ==================== RECENT ORDERS ==================== */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white">
        <div className="flex flex-wrap items-start justify-between gap-3 p-5 lg:px-6">
          <div>
            <h2 className="text-[17px] leading-6 font-bold text-[#111827]">Đơn hàng gần đây</h2>
            <p className="mt-1 text-[12px] leading-4 text-[#6B7280]">
              {recentOrders.length} đơn mới nhất · Cập nhật {formatDate(new Date())}
            </p>
          </div>
          <Link
            to="/admin/don-hang"
            className="hidden items-center gap-1.5 text-[12.5px] font-semibold text-[#DC2626] transition-colors hover:text-[#B91C1C] sm:inline-flex"
          >
            Xem tất cả đơn hàng
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="px-5 pb-8 text-center text-sm text-gray-500 lg:px-6">Chưa có đơn hàng</p>
        ) : (
          <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F9FAFB] text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                  <th scope="col" className="py-3 pr-4 pl-5 font-semibold lg:pl-6">
                    Mã đơn / Ngày đặt
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Khách hàng
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Tổng tiền
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Trạng thái
                  </th>
                  <th scope="col" className="py-3 pr-5 pl-4 text-right font-semibold lg:pr-6">
                    Tác vụ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F4]">
                {recentOrders.map((order) => (
                  <tr key={order._id} className="transition-colors hover:bg-[#FAFAFA]">
                    <td className="py-4 pr-4 pl-5 align-top lg:pl-6">
                      {/* Server has no orderNumber field → legacy id-derived code. */}
                      <span className="block font-semibold text-[#111827]">
                        #{order._id.slice(-8).toUpperCase()}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[#9CA3AF]">
                        {formatDate(order.createdAt)}
                      </span>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <span className="block font-medium text-[#111827]">{order.customer.name}</span>
                      {order.items[0] && (
                        <span className="mt-0.5 block truncate text-[11px] text-[#9CA3AF]" title={order.items[0].name}>
                          {order.items[0].name} · SL {order.items[0].quantity}
                          {order.items.length > 1 && ` +${order.items.length - 1}`}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right align-top font-semibold text-[#111827] tabular-nums">
                      {formatCurrency(order.total)}
                    </td>
                    <td className="px-4 py-4 align-top">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="py-4 pr-5 pl-4 text-right align-top lg:pr-6">
                      <Link
                        to="/admin/don-hang"
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#DC2626] transition-colors hover:text-[#B91C1C]"
                        title="Xem chi tiết đơn hàng"
                      >
                        Chi tiết
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked order cards — Figma `mobile-admin-dashboard` */}
          <div className="divide-y divide-[#F1F2F4] md:hidden">
            {recentOrders.map((order) => (
              <div key={order._id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#111827]">
                      #{order._id.slice(-8).toUpperCase()}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#9CA3AF]">{formatDate(order.createdAt)}</p>
                  </div>
                </div>

                <p className="mt-3 text-[13px] font-medium text-[#111827]">{order.customer.name}</p>
                {order.items[0] && (
                  <p className="mt-0.5 truncate text-[11px] text-[#9CA3AF]" title={order.items[0].name}>
                    {order.items[0].name} · SL {order.items[0].quantity}
                    {order.items.length > 1 && ` +${order.items.length - 1}`}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between gap-3">
                  <OrderStatusBadge status={order.status} />
                  <span className="text-[13px] font-semibold text-[#111827] tabular-nums">
                    {formatCurrency(order.total)}
                  </span>
                </div>

                <Link
                  to="/admin/don-hang"
                  className="mt-3 flex h-10 w-full items-center justify-center gap-1 rounded-lg border border-[#E5E7EB] text-[12px] font-semibold text-[#111827] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
                >
                  Chi tiết
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
          </>
        )}

        <div className="flex items-center justify-between border-t border-[#E5E7EB] px-5 py-4 text-[12px] text-[#6B7280] lg:px-6">
          <span>
            Hiển thị {recentOrders.length} / {recentTotal} đơn
          </span>
          {/* Screen pager is mock-only; full pagination lives on the orders screen. */}
        </div>

        {recentOrders.length > 0 && (
          <div className="px-4 pb-4 md:hidden">
            <Link
              to="/admin/don-hang"
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-[#DC2626] text-[13px] font-semibold text-white transition-colors hover:bg-[#B91C1C]"
            >
              Xem tất cả đơn hàng
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      {/* ==================== TOP 5 PRODUCTS (kept from the previous dashboard) ==================== */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:p-6">
        <h2 className="text-[17px] leading-6 font-bold text-[#111827]">Top 5 sản phẩm bán chạy</h2>
        <p className="mt-1 text-[12px] leading-4 text-[#6B7280]">Xếp hạng theo sản lượng đã bán</p>

        {bestSelling.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">Chưa có dữ liệu</p>
        ) : (
          <div className="mt-5 flex flex-col gap-3">
            {bestSelling.map((product, index) => (
              <div
                key={product._id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={
                      index === 0
                        ? 'flex size-6 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-white'
                        : 'flex size-6 shrink-0 items-center justify-center rounded-md bg-[#F3F4F6] text-xs font-bold text-[#111827]'
                    }
                  >
                    {index + 1}
                  </span>
                  <img
                    src={resolveImageUrl(product.image)}
                    alt=""
                    className="size-10 shrink-0 rounded-lg border border-[#E5E7EB] object-cover"
                  />
                  <div className="flex min-w-0 flex-col">
                    <Link
                      to="/admin/san-pham"
                      className="line-clamp-1 text-xs font-bold text-[#111827] hover:text-primary"
                    >
                      {product.name}
                    </Link>
                    <span className="text-[11px] text-gray-500">
                      Doanh thu: {formatCurrency(product.revenue)}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <span className="block text-xs font-bold text-primary">{product.totalSold}</span>
                  <span className="block text-[10px] text-gray-500">đã bán</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
