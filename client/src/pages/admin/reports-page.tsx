import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { BarChart3, Download, RefreshCw, ShoppingCart, TrendingUp, Users, Wallet } from 'lucide-react'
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
import { statsApi } from '@/services'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatCurrency, resolveImageUrl } from '@/lib'
import { API_URL } from '@/services/apiClient'
import type { BestSellingProduct, OrdersByStatus, RevenuePeriod, RevenuePoint, StatsOverview } from '@/types'

/**
 * Sales report page — implements the Figma frame `47:30895 — 3D RUBY — Báo cáo`.
 *
 * The screen's date-range pickers ("Từ 26/10/2026 → Đến 01/11/2026") and its
 * "Nhóm theo: Ngày" selector have no backing endpoint: `/admin/stats/*` only
 * exposes `revenue?days=N` and `revenue-period?period=day|week|month|year`
 * (`statsController.ts:21-23`). The header therefore offers the four supported
 * periods instead of inventing custom ranges or grouping options.
 *
 * The "Số đơn" column is omitted from the product table because no endpoint
 * returns per-product order counts — quantity (`totalSold`) and revenue are the
 * real `best-selling` fields. Everything else (KPIs, daily bars, status list,
 * product revenue, share, total row, Excel export) uses existing endpoints.
 */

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

export default function AdminReportsPage() {
  useDocumentTitle('Báo cáo')

  const [stats, setStats] = useState<StatsOverview | null>(null)
  const [revenue, setRevenue] = useState<RevenuePoint[]>([])
  const [byStatus, setByStatus] = useState<OrdersByStatus[]>([])
  const [products, setProducts] = useState<BestSellingProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState<RevenuePeriod>('month')
  const [periodRevenue, setPeriodRevenue] = useState<number | null>(null)
  const [periodOrders, setPeriodOrders] = useState<number>(0)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void Promise.all([
      statsApi.overview(),
      statsApi.revenue(30),
      statsApi.ordersByStatus(),
      statsApi.bestSelling(20),
    ])
      .then(([ov, rev, statuses, best]) => {
        if (cancelled) return
        setStats(ov)
        setRevenue(rev)
        setByStatus(statuses)
        setProducts(best)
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
        setPeriodOrders(r?.orders ?? 0)
      })
      .catch(() => {})
  }, [period])

  const chartData = revenue.map((r) => ({
    ...r,
    date: `${r.date.slice(8)}/${r.date.slice(5, 7)}`,
  }))
  const hasRevenueData = revenue.some((point) => point.revenue > 0)
  const axisInMillions = revenue.some((point) => point.revenue >= 5_000_000)

  const totalOrders = stats?.totalOrders ?? 0
  const totalRevenue = stats?.totalRevenue ?? 0
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0

  const statusTotal = byStatus.reduce((sum, s) => sum + s.count, 0)
  const maxStatusCount = byStatus.reduce((max, s) => Math.max(max, s.count), 0)
  const productRevenueTotal = products.reduce((sum, p) => sum + p.revenue, 0)

  const handleExport = () => {
    window.open(`${API_URL}/admin/stats/export-excel`, '_blank')
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64 rounded bg-[#E5E7EB]" />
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

  return (
    <div className="space-y-6">
      {/* ==================== PAGE HEADER ==================== */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-[#111827] lg:text-[30px]">
            Báo cáo bán hàng
          </h1>
          <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">
            Doanh số, trạng thái đơn hàng và hiệu quả từng sản phẩm.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg border border-[#E5E7EB] bg-white px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
        >
          <Download className="size-4" aria-hidden="true" />
          Xuất báo cáo
        </button>
      </div>

      {/* ==================== FILTERS ==================== */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="report-period" className="text-[11px] font-medium text-[#6B7280]">
            Kỳ báo cáo
          </label>
          <Select value={period} onValueChange={(v) => setPeriod(v as RevenuePeriod)}>
            <SelectTrigger
              id="report-period"
              className="h-10 min-w-[186px] rounded-lg border-[#E5E7EB] bg-white text-[13px] font-medium text-[#111827] shadow-none"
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
        </div>

        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="inline-flex size-10 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
          aria-label="Làm mới dữ liệu"
          title="Làm mới"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
        </button>

        <p className="pb-2 text-[12px] text-[#6B7280]">Đơn đã thanh toán · Đơn vị VNĐ</p>
      </div>

      {/* ==================== KPI CARDS ==================== */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <ReportKpi
          label="Doanh số đã thanh toán"
          value={formatCurrency(periodRevenue ?? 0)}
          note={`${periodOrders.toLocaleString('vi-VN')} đơn trong kỳ`}
          icon={Wallet}
        />
        <ReportKpi
          label="Số đơn hàng"
          value={totalOrders.toLocaleString('vi-VN')}
          note={`${(stats?.pendingOrders ?? 0).toLocaleString('vi-VN')} đơn chờ xác nhận`}
          icon={ShoppingCart}
        />
        <ReportKpi
          label="Khách hàng"
          value={(stats?.totalCustomers ?? 0).toLocaleString('vi-VN')}
          note="Tài khoản khách hàng đã đăng ký"
          icon={Users}
        />
        <ReportKpi
          label="Giá trị đơn trung bình"
          value={formatCurrency(Math.round(averageOrderValue))}
          note={`Doanh số / ${totalOrders.toLocaleString('vi-VN')} đơn`}
          icon={TrendingUp}
        />
      </section>

      {/* ==================== CHART + STATUS ==================== */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="min-w-0 rounded-xl border border-[#E5E7EB] bg-white p-5 lg:p-6 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] leading-6 font-bold text-[#111827]">Doanh số theo ngày</h2>
              <p className="mt-1 text-[12px] leading-4 text-[#6B7280]">
                Tổng giá trị đơn đã thanh toán · 30 ngày gần nhất
              </p>
            </div>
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
          <h2 className="text-[17px] leading-6 font-bold text-[#111827]">Đơn hàng theo trạng thái</h2>

          {statusTotal === 0 ? (
            <div className="flex h-[300px] items-center justify-center text-sm text-gray-500">
              Chưa có đơn hàng
            </div>
          ) : (
            <>
              <p className="mt-6 text-[28px] leading-none font-bold text-[#111827] tabular-nums">
                {statusTotal}
              </p>
              <p className="mt-2 text-[12px] leading-4 text-[#6B7280]">Tổng đơn trong kỳ</p>

              <ul className="mt-6 space-y-5">
                {byStatus.map((status) => {
                  const color = STATUS_COLORS[status.status] ?? '#9CA3AF'
                  const width = maxStatusCount > 0 ? (status.count / maxStatusCount) * 100 : 0
                  return (
                    <li key={status.status}>
                      <div className="flex items-center justify-between gap-3 text-[12.5px]">
                        <span className="text-[#4B5563]">{STATUS_LABELS[status.status] ?? status.status}</span>
                        <span className="font-semibold text-[#111827] tabular-nums">{status.count} đơn</span>
                      </div>
                      <span className="mt-2 block h-[3px] w-full overflow-hidden rounded-full bg-[#F3F4F6]" aria-hidden="true">
                        <span className="block h-full rounded-full" style={{ width: `${width}%`, background: color }} />
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      </section>

      {/* ==================== PRODUCT REVENUE TABLE ==================== */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white">
        <div className="p-5 lg:px-6">
          <h2 className="text-[17px] leading-6 font-bold text-[#111827]">Doanh số theo sản phẩm</h2>
          <p className="mt-1 text-[12px] leading-4 text-[#6B7280]">
            Xếp hạng theo doanh thu thật từ đơn đã thanh toán
          </p>
        </div>

        {products.length === 0 ? (
          <p className="px-5 pb-8 text-center text-sm text-gray-500 lg:px-6">Chưa có dữ liệu sản phẩm</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F9FAFB] text-[10px] font-semibold tracking-[0.1em] text-[#6B7280] uppercase">
                  <th scope="col" className="py-3 pr-4 pl-5 font-semibold lg:pl-6">
                    Sản phẩm
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Số lượng
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Doanh số
                  </th>
                  <th scope="col" className="py-3 pr-5 pl-4 text-right font-semibold lg:pr-6">
                    Tỷ trọng
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F4]">
                {products.map((product) => {
                  const share = productRevenueTotal > 0 ? (product.revenue / productRevenueTotal) * 100 : 0
                  return (
                    <tr key={product._id} className="transition-colors hover:bg-[#FAFAFA]">
                      <td className="py-3.5 pr-4 pl-5 lg:pl-6">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveImageUrl(product.image)}
                            alt=""
                            className="size-10 shrink-0 rounded border border-[#E5E7EB] object-cover"
                          />
                          <div className="min-w-0">
                            <span className="block truncate font-semibold text-[#111827]">{product.name}</span>
                            <span className="block truncate text-[11px] text-gray-400">{product.slug}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right text-gray-600 tabular-nums">
                        {product.totalSold.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#111827] tabular-nums">
                        {formatCurrency(product.revenue)}
                      </td>
                      <td className="py-3.5 pr-5 pl-4 text-right text-gray-600 tabular-nums lg:pr-6">
                        {share.toFixed(1)}%
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] px-5 py-4 lg:px-6">
          <span className="text-[13px] text-gray-500">
            Tổng cộng · {products.length} sản phẩm
          </span>
          <span className="text-[15px] font-bold text-[#111827] tabular-nums">
            {formatCurrency(productRevenueTotal)} · 100%
          </span>
        </div>
      </section>

      <p className="flex items-start gap-2 text-[12px] leading-relaxed text-gray-500">
        <BarChart3 className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden="true" />
        Doanh số tính trên giá trị sản phẩm của đơn đã thanh toán; phí giao hàng và giảm giá
        được ghi nhận riêng theo dữ liệu đơn hàng. Xuất báo cáo để xem chi tiết đầy đủ.
      </p>

      <div>
        <Link
          to="/admin"
          className="text-[12px] font-semibold text-primary transition-colors hover:text-primary/80"
        >
          ← Về tổng quan
        </Link>
      </div>
    </div>
  )
}

function ReportKpi({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string
  value: string
  note: string
  icon: typeof Wallet
}) {
  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[12px] leading-5 font-medium text-[#6B7280]">{label}</span>
        <Icon className="size-[18px] shrink-0 text-[#DC2626]" aria-hidden="true" />
      </div>
      <p className="mt-3 text-[21px] leading-none font-bold tracking-tight text-[#111827] tabular-nums sm:text-[26px]">
        {value}
      </p>
      <p className="mt-4 border-t border-[#E5E7EB] pt-3 text-[11px] leading-4 text-[#6B7280] sm:text-[11.5px]">
        {note}
      </p>
    </div>
  )
}
