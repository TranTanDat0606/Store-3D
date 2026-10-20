import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Eye,
  ImageOff,
  LayoutGrid,
  Pencil,
  Plus,
  Search,
  SearchX,
  Table2,
  Trophy,
} from 'lucide-react'
import { productApi, categoryApi, statsApi } from '@/services'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Pagination } from '@/components/common/pagination'
import { formatCurrency, resolveImageUrl } from '@/lib'
import { cn } from '@/lib/utils'
import type { Category, PaginationMeta, Product, ProductStatus } from '@/types'

/**
 * PLAN 6 T3 — honest-omit ledger for `.stitch/designs/admin-products.html`
 * (plan decisions #3/#4/#5/#7 · survey §1.2; server contract = `productQuerySchema`
 * server/src/validators/product.ts:31-52 + `parsePagination`/`FRIENDLY_SORT`
 * server/src/utils/apiFeatures.ts:61-76).
 *
 * Every screen slot without a real data source is omitted here, none rendered:
 * - **KPI "Tổng giá trị kho hàng 1.848.500.000 ₫" + "+14.2% so với tháng trước"**
 *   — inventory value = Σ(stock × price) over ALL products = cross-page arithmetic
 *   beyond decision #4 (only loaded page or `pagination.total`) → omitted.
 * - **KPI "Bán chạy nhất tháng … 342 bản đã giao"** — a real source exists
 *   (`GET /admin/stats/best-selling?limit=1`, routes/stats.ts) but it is ALL-TIME
 *   total sold (statsService best-selling, no monthly granularity) → rendered as
 *   "Bán chạy nhất" with the real `totalSold`; "tháng"/"bản đã giao" claims dropped
 *   (site JSDoc below). With 0 orders the honest empty sub-line renders.
 * - **KPI "Cảnh báo thiếu hụt kho 18 mẫu (14%)"** — count kept from the LEGACY
 *   derivation (stock 1–10 within the fully-loaded `status=active&limit=100` page,
 *   decision #4 loaded-page value); the "(14%)" ratio is beyond decision #4 → omitted.
 * - **Chips "Tất cả 128 / Đang bán 110 / Hết hàng 18 / Tạm ẩn / Lưu nháp 5"** —
 *   counts = real `pagination.total` per status (4 legacy/1 additive `limit=1`
 *   list calls, decision #4); "Lưu nháp" (draft) has NO server enum
 *   (`ProductStatus` = active|inactive|out-of-stock, types/index.ts:44) → merged
 *   into "Tạm ẩn" (inactive) only (site JSDoc below).
 * - **"Xuất Excel" / "Nhập file"** — no product export/import endpoint exists
 *   (`GET /admin/stats/export-excel` = the ORDERS workbook, routes/stats.ts:14 —
 *   mislabeling it here would be dishonest) → omitted.
 * - **Row checkboxes + bulk select, "Sao chép mẫu SKU" (no SKU field in
 *   `createProductSchema`), "Xem không gian 3D AR" (no AR/3D-view capability),
 *   per-row "Xóa" (product delete lives on the `admin-product-edit` danger zone,
 *   Plan 6 T4), "Mở bán lại" quick action** → omitted (no endpoints/fields).
 * - **Column "Tên mẫu in & Mã SKU"** → "Tên mẫu in" (no SKU field); the real
 *   `material · printerType` renders under the name instead (server fields).
 * - **Stock progress bars ("Dồi dào 80%")** — mock scale → real `stock` number +
 *   honest threshold label only, no bar.
 * - **Pagination "1…16" mock** → real `pagination` envelope (server page/limit≤100).
 *
 * Server-supported query params wired (decision #5, all from `productQuerySchema`):
 * `page`, `limit` (12), `search` (searchFields `['name']` — productService.ts:47,
 * hence the name-only placeholder), `category` (category `_id`, legacy), `status`
 * (admin passthrough GAP-1), `minPrice`/`maxPrice` (legacy price ranges), plus
 * additive `material` (server enum) and `sort` (FRIENDLY_SORT keys `newest`/
 * `price-asc`/`price-desc`, `best-selling` branch productService.ts:41, and the
 * sanitized raw passthrough `stock` — apiFeatures.ts:72).
 */

/** Chip/row status presentation. Labels unchanged (imported by `product-edit-page.tsx`); tones aligned to the screen palette. */
export const PRODUCT_STATUS_META: Record<ProductStatus, { label: string; className: string }> = {
  active: { label: 'Đang bán', className: 'border-success/30 bg-success/10 text-success' },
  inactive: { label: 'Ẩn', className: 'border-border bg-muted text-muted-foreground' },
  'out-of-stock': { label: 'Hết hàng', className: 'border-destructive/30 bg-destructive/10 text-destructive' },
}

const PRICE_RANGES = [
  { label: 'Tất cả mức giá', min: undefined, max: undefined },
  { label: 'Dưới 500.000 ₫', min: undefined, max: 500000 },
  { label: '500.000 – 1.000.000 ₫', min: 500000, max: 1000000 },
  { label: '1.000.000 – 3.000.000 ₫', min: 1000000, max: 3000000 },
  { label: 'Trên 3.000.000 ₫', min: 3000000, max: undefined },
] as const

/** Screen status chips → real `status` query values (counts = per-status `pagination.total`, see ledger). */
const STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: 'active', label: 'Đang bán' },
  { value: 'out-of-stock', label: 'Hết hàng' },
  { value: 'inactive', label: 'Tạm ẩn' },
] as const

/** Screen sort options → server-supported keys only (ledger: FRIENDLY_SORT + best-selling branch + sanitized `stock` passthrough). */
const SORT_OPTIONS = [
  { value: '', label: 'Mới nhất' },
  { value: 'best-selling', label: 'Bán chạy nhất' },
  { value: 'stock', label: 'Tồn kho thấp nhất' },
  { value: 'price-asc', label: 'Giá: Thấp đến Cao' },
  { value: 'price-desc', label: 'Giá: Cao đến Thấp' },
] as const

/** Material filter = server enum labels verbatim (`createProductSchema` material enum; survey §1.3: design's material chip names ≠ enums → render enums only). */
const MATERIAL_OPTIONS = ['PLA', 'PETG', 'ABS', 'Resin'] as const

/** Honest threshold labels on the real `stock` value (presentation only — no fabricated bar/percentage, see ledger). */
function stockTone(stock: number): { label: string; className: string } {
  if (stock <= 0) return { label: 'Cần in gấp', className: 'border-destructive/30 bg-destructive/10 text-destructive' }
  if (stock <= 10) return { label: 'Sắp hết', className: 'border-warning/30 bg-warning/10 text-warning' }
  return { label: 'Dồi dào', className: 'border-success/30 bg-success/10 text-success' }
}

interface Stats {
  total: number
  active: number
  lowStock: number
  outOfStock: number
  inactive: number
}

interface TableSkeletonProps {
  rows?: number
}

function TableSkeleton({ rows = 6 }: TableSkeletonProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="border-border">
          {['Hình ảnh', 'Tên mẫu in', 'Danh mục', 'Giá bán thực tế', 'Tồn kho xưởng', 'Trạng thái', 'Thao tác'].map((h) => (
            <TableHead key={h} className="text-muted-foreground">{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: rows }).map((_, i) => (
          <TableRow key={i} className="border-border">
            <TableCell><Skeleton className="size-12 rounded-lg bg-muted" /></TableCell>
            <TableCell>
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-40 bg-muted" />
                <Skeleton className="h-3 w-24 bg-muted" />
              </div>
            </TableCell>
            <TableCell><Skeleton className="h-4 w-20 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-4 w-24 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-4 w-16 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-5 w-20 rounded-full bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-8 w-20 bg-muted" /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export default function AdminProductsPage() {
  useDocumentTitle('Quản lý sản phẩm')
  const navigate = useNavigate()
  const [products, setProducts] = useState<Product[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [statsLoading, setStatsLoading] = useState(true)
  const [stats, setStats] = useState<Stats>({ total: 0, active: 0, lowStock: 0, outOfStock: 0, inactive: 0 })
  /** Real top seller from `GET /admin/stats/best-selling?limit=1` (all-time `totalSold`); null = no sold item yet (ledger). */
  const [bestSeller, setBestSeller] = useState<{ name: string; totalSold: number } | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [priceRange, setPriceRange] = useState('')
  /** Additive, server-supported (`productQuerySchema.material` / `.sort` — see ledger). */
  const [material, setMaterial] = useState('')
  const [sort, setSort] = useState('')
  /** Screen "Chế độ xem" toggle (table/grid) — client presentation of the SAME loaded rows. */
  const [view, setView] = useState<'table' | 'grid'>('table')
  const [refreshKey, _setRefreshKey] = useState(0)
  const [preview, setPreview] = useState<Product | null>(null)

  const hasActiveFilters = Boolean(debouncedSearch.trim() || category || status || priceRange || material)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, category, status, priceRange, material, sort])

  const selectedPrice = useMemo(
    () => PRICE_RANGES.find((r) => r.label === priceRange) ?? PRICE_RANGES[0],
    [priceRange],
  )

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    productApi
      .list({
        page,
        limit: 12,
        search: debouncedSearch.trim() || undefined,
        category: category || undefined,
        status: status || undefined,
        minPrice: selectedPrice?.min,
        maxPrice: selectedPrice?.max,
        // Additive server-supported params (ledger; `productQuerySchema` material/sort).
        material: material || undefined,
        sort: sort || undefined,
      })
      .then((res) => {
        if (cancelled) return
        setProducts(res.data)
        setMeta(res.pagination)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [page, debouncedSearch, category, status, selectedPrice, material, sort, refreshKey])

  useEffect(() => {
    let cancelled = false
    setStatsLoading(true)
    void Promise.all([
      productApi.list({ limit: 1 }),
      productApi.list({ limit: 1, status: 'active' }),
      productApi.list({ limit: 100, status: 'active' }),
      productApi.list({ limit: 1, status: 'out-of-stock' }),
      categoryApi.all(),
      // Additive: inactive total for the screen's "Tạm ẩn" chip + real top seller for KPI 3 (ledger).
      productApi.list({ limit: 1, status: 'inactive' }),
      statsApi.bestSelling(1),
    ])
      .then(([all, activeRes, activeSample, outOfStockRes, cats, inactiveRes, best]) => {
        if (cancelled) return
        const lowStock = activeSample.data.filter((p) => p.stock > 0 && p.stock <= 10).length
        setStats({
          total: all.pagination.total,
          active: activeRes.pagination.total,
          lowStock,
          outOfStock: outOfStockRes.pagination.total,
          inactive: inactiveRes.pagination.total,
        })
        setCategories(cats)
        const top = best[0]
        setBestSeller(top && top.totalSold > 0 ? { name: top.name, totalSold: top.totalSold } : null)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setStatsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  const resetFilters = () => {
    setSearch('')
    setDebouncedSearch('')
    setCategory('')
    setStatus('')
    setPriceRange('')
    setMaterial('')
    setSort('')
    setPage(1)
  }

  const firstItem = meta ? (meta.page - 1) * meta.limit + 1 : 0
  const lastItem = meta ? Math.min(meta.page * meta.limit, meta.total) : 0

  const chipCount = (value: string) =>
    value === '' ? stats.total
      : value === 'active' ? stats.active
      : value === 'out-of-stock' ? stats.outOfStock
      : stats.inactive

  const renderActions = (product: Product) => (
    <div className="flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setPreview(product)}
        aria-label="Xem nhanh"
        title="Xem nhanh"
        className="size-11 text-muted-foreground hover:bg-muted hover:text-primary"
      >
        <Eye className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigate(`/admin/san-pham/${product._id}`)}
        aria-label="Chỉnh sửa sản phẩm"
        title="Chỉnh sửa sản phẩm"
        className="size-11 text-muted-foreground hover:bg-muted hover:text-primary"
      >
        <Pencil className="size-4" />
      </Button>
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Header: breadcrumb + H1 + real-SKU badge + description (screen copy; mock "128" → real total). */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <nav className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label="Đường dẫn trang">
            <span>STORE 3D</span>
            <ChevronRight className="size-3" />
            <span>Kho hàng hóa</span>
            <ChevronRight className="size-3" />
            <span className="text-foreground">Quản lý sản phẩm</span>
          </nav>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Quản lý sản phẩm</h1>
            <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              {statsLoading ? '…' : stats.total} SKU
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản lý danh mục {statsLoading ? '…' : stats.total} mẫu in 3D công nghệ Resin 8K Ultra &amp; FDM cao cấp, giá bán và tồn xưởng.
          </p>
        </div>
        <Button onClick={() => navigate('/admin/san-pham/new')} className="min-h-11 shrink-0">
          <Plus className="size-4" />
          Thêm sản phẩm mới
        </Button>
        {/* Omitted: "Xuất Excel" / "Nhập file" — no product export/import endpoint (see ledger). */}
      </div>

      {/* ==================== KPI CARDS (screen: 4 cards → 3 honest, see ledger) ==================== */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {statsLoading ? (
          <>
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-[104px] rounded-2xl bg-muted" />
            ))}
          </>
        ) : (
          <>
            {/* Card: "Mẫu in sẵn sàng bán" — real `pagination.total` for status=active / all (decision #4). */}
            <Card className="border-border bg-card/50 py-0 transition-colors hover:border-primary/40">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="min-w-0">
                  <span className="text-xs font-medium text-muted-foreground">Mẫu in sẵn sàng bán</span>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                    {stats.active} <span className="text-sm font-normal text-muted-foreground">/ {stats.total} mẫu</span>
                  </p>
                </div>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-success/30 bg-success/10 text-success">
                  <CheckCircle2 className="size-4" />
                </span>
              </CardContent>
            </Card>
            {/* Card: "Cảnh báo thiếu hụt kho" — legacy loaded-page derivation preserved; "(14%)" ratio omitted (ledger). */}
            <Card className="border-border bg-card/50 py-0 transition-colors hover:border-primary/40">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="min-w-0">
                  <span className="text-xs font-medium text-muted-foreground">Cảnh báo thiếu hụt kho</span>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                    {stats.lowStock} <span className="text-sm font-normal text-muted-foreground">mẫu</span>
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-destructive">Cần cấp lệnh in xưởng gấp</p>
                </div>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
                  <AlertTriangle className="size-4" />
                </span>
              </CardContent>
            </Card>
            {/* Card: "Bán chạy nhất" — real `GET /admin/stats/best-selling?limit=1` top seller; no monthly granularity (ledger). */}
            <Card className="border-border bg-card/50 py-0 transition-colors hover:border-primary/40">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="min-w-0">
                  <span className="text-xs font-medium text-muted-foreground">Bán chạy nhất</span>
                  <p className="mt-1 truncate text-base font-bold tracking-tight text-foreground">
                    {bestSeller?.name ?? 'Chưa có sản phẩm bán chạy'}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-primary">
                    {bestSeller ? `${bestSeller.totalSold} đã bán` : 'Chưa có đơn hàng'}
                  </p>
                </div>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                  <Trophy className="size-4" />
                </span>
              </CardContent>
            </Card>
          </>
        )}
      </section>

      {/* ==================== MAIN PANEL: status chips + view toggle + filter bar + table/grid ==================== */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card/50">
        {/* Screen tab-switcher row: status chips (counts = per-status `pagination.total`) + "Chế độ xem". */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 pt-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo trạng thái">
            {STATUS_TABS.map((tab) => {
              const active = status === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatus(tab.value)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-1.5 rounded-t-lg border-t-2 px-3 text-xs font-semibold transition-colors',
                    active
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  )}
                >
                  {tab.label}
                  <span className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-mono',
                    active ? 'bg-background text-primary' : 'bg-muted text-muted-foreground',
                  )}>
                    {statsLoading ? '…' : chipCount(tab.value)}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="flex items-center gap-1.5 pb-2">
            <span className="text-xs text-muted-foreground">Chế độ xem:</span>
            <Button
              variant={view === 'table' ? 'secondary' : 'ghost'}
              size="icon"
              onClick={() => setView('table')}
              aria-label="Chế độ bảng chi tiết"
              aria-pressed={view === 'table'}
              title="Chế độ bảng chi tiết"
              className={cn('size-11', view === 'table' ? 'text-primary' : 'text-muted-foreground')}
            >
              <Table2 className="size-4" />
            </Button>
            <Button
              variant={view === 'grid' ? 'secondary' : 'ghost'}
              size="icon"
              onClick={() => setView('grid')}
              aria-label="Chế độ lưới ảnh thẻ"
              aria-pressed={view === 'grid'}
              title="Chế độ lưới ảnh thẻ"
              className={cn('size-11', view === 'grid' ? 'text-primary' : 'text-muted-foreground')}
            >
              <LayoutGrid className="size-4" />
            </Button>
          </div>
        </div>

        {/* Filter bar: search (`search` — name only) + category + material + price (legacy) + sort + reset. */}
        <div className="flex flex-col gap-2 border-b border-border bg-muted/30 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:min-w-[240px]">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Lọc theo tên mẫu in..."
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger size="sm" className="min-h-11">
                <SelectValue placeholder="Danh mục" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Tất cả danh mục</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={material} onValueChange={setMaterial}>
              <SelectTrigger size="sm" className="min-h-11">
                <SelectValue placeholder="Vật liệu" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Tất cả vật liệu</SelectItem>
                {MATERIAL_OPTIONS.map((m) => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={priceRange} onValueChange={setPriceRange}>
              <SelectTrigger size="sm" className="min-h-11">
                <SelectValue placeholder="Khoảng giá" />
              </SelectTrigger>
              <SelectContent>
                {PRICE_RANGES.map((r) => (
                  <SelectItem key={r.label} value={r.label}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger size="sm" className="min-h-11">
                <SelectValue placeholder="Sắp xếp" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className="min-h-11 text-muted-foreground"
            >
              Đặt lại
            </Button>
          </div>
        </div>

        {loading ? (
          <TableSkeleton />
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-muted">
              <SearchX className="size-7 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">Không tìm thấy sản phẩm</p>
              <p className="mt-1 text-sm text-muted-foreground">Thử thay đổi từ khóa hoặc bộ lọc của bạn.</p>
            </div>
            <Button variant="outline" size="sm" onClick={resetFilters} className="mt-1 min-h-11">
              Xóa bộ lọc
            </Button>
          </div>
        ) : view === 'table' ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead className="w-16 text-muted-foreground">Hình ảnh</TableHead>
                  <TableHead className="min-w-[220px] text-muted-foreground">Tên mẫu in</TableHead>
                  <TableHead className="text-muted-foreground">Danh mục</TableHead>
                  <TableHead className="text-muted-foreground">Giá bán thực tế</TableHead>
                  <TableHead className="text-muted-foreground">Tồn kho xưởng</TableHead>
                  <TableHead className="text-muted-foreground">Trạng thái</TableHead>
                  <TableHead className="text-right text-muted-foreground">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const statusMeta = PRODUCT_STATUS_META[product.status]
                  const categoryName = typeof product.category === 'object' ? product.category.name : ''
                  const tone = stockTone(product.stock)
                  return (
                    <TableRow key={product._id} className="group border-border transition-colors duration-150 hover:bg-muted/40">
                      <TableCell>
                        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                          {product.images[0] ? (
                            <img src={resolveImageUrl(product.images[0])} alt={product.name} loading="lazy" className="size-full object-cover" />
                          ) : (
                            <ImageOff className="size-5 text-muted-foreground" />
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[220px]">
                        <Link
                          to={`/admin/san-pham/${product._id}`}
                          className="line-clamp-1 text-sm font-semibold text-foreground transition-colors hover:text-primary"
                        >
                          {product.name}
                        </Link>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {product.material} · {product.printerType}
                          <span className="font-mono"> · {product.slug}</span>
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {categoryName || '—'}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="flex flex-col items-start">
                          <span className="font-mono text-sm font-bold text-primary">{formatCurrency(product.salePrice)}</span>
                          {product.originalPrice > product.salePrice && (
                            <span className="font-mono text-xs text-muted-foreground line-through">{formatCurrency(product.originalPrice)}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="flex flex-col items-start">
                          <span className="font-mono text-sm font-semibold text-foreground">{product.stock.toLocaleString('vi-VN')} sản phẩm</span>
                          <span className={cn('rounded-full border px-1.5 py-0.5 text-[10px] font-semibold', tone.className)}>{tone.label}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={cn('gap-1.5', statusMeta.className)}>
                          <span className="size-1.5 rounded-full bg-current" />
                          {statusMeta.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{renderActions(product)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          /* Grid mode: same loaded rows as cards (client presentation only). */
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {products.map((product) => {
              const statusMeta = PRODUCT_STATUS_META[product.status]
              const categoryName = typeof product.category === 'object' ? product.category.name : ''
              const tone = stockTone(product.stock)
              return (
                <div key={product._id} className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card/50 transition-colors hover:border-primary/40">
                  <div className="relative aspect-[4/3] bg-muted">
                    {product.images[0] ? (
                      <img src={resolveImageUrl(product.images[0])} alt={product.name} loading="lazy" className="size-full object-cover" />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <ImageOff className="size-7 text-muted-foreground" />
                      </div>
                    )}
                    <span className="absolute top-2 right-2">
                      <Badge className={cn('gap-1.5', statusMeta.className)}>
                        <span className="size-1.5 rounded-full bg-current" />
                        {statusMeta.label}
                      </Badge>
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
                    <div className="min-w-0">
                      <Link
                        to={`/admin/san-pham/${product._id}`}
                        className="line-clamp-1 text-sm font-semibold text-foreground transition-colors hover:text-primary"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{categoryName || '—'} · {product.material}</p>
                    </div>
                    <div className="mt-auto flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-mono text-sm font-bold text-primary">{formatCurrency(product.salePrice)}</p>
                        <p className={cn('font-mono text-xs', tone.className)}>{product.stock} · {tone.label}</p>
                      </div>
                      {renderActions(product)}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination: real `pagination` envelope only (screen's "1…16" mock → server values). */}
        {meta && meta.totalPages > 1 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 sm:flex-row sm:px-6">
            <p className="text-sm text-muted-foreground">
              Hiển thị {firstItem} – {lastItem} trong tổng số <span className="font-semibold text-primary">{meta.total}</span> mẫu sản phẩm
            </p>
            <Pagination meta={meta} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* Quick-view preview dialog (legacy functionality preserved; screen's 3D-AR preview has no backing → ledger). */}
      <Dialog open={preview !== null} onOpenChange={(open) => { if (!open) setPreview(null) }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{preview?.name}</DialogTitle>
          </DialogHeader>
          {preview && (
            <div className="grid gap-4 sm:grid-cols-2">
              <img src={resolveImageUrl(preview.images[0] ?? '')} alt={preview.name} className="aspect-square w-full rounded-xl border border-border object-contain" />
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>
                  <span className="text-muted-foreground">Danh mục: </span>
                  {typeof preview.category === 'object' ? preview.category.name : '—'}
                </p>
                <p>
                  <span className="text-muted-foreground">Chất liệu: </span>{preview.material} · {preview.printerType}
                </p>
                <p>
                  <span className="text-muted-foreground">Kích thước: </span>{preview.size || '—'}
                </p>
                <p>
                  <span className="text-muted-foreground">Tồn kho: </span>{preview.stock}
                </p>
                <p>
                  <span className="text-muted-foreground">Giá bán: </span>
                  <span className="font-semibold text-primary">{formatCurrency(preview.salePrice)}</span>
                </p>
                {preview.originalPrice > preview.salePrice && (
                  <p>
                    <span className="text-muted-foreground">Giá gốc: </span>
                    <span className="line-through">{formatCurrency(preview.originalPrice)}</span>
                  </p>
                )}
                <p className="text-muted-foreground">
                  Đánh giá: <span className="text-warning">★ {preview.rating}</span> ({preview.reviewCount})
                </p>
                <Button onClick={() => navigate(`/admin/san-pham/${preview._id}`)} className="w-full min-h-11">
                  <Pencil className="size-4" />
                  Chỉnh sửa sản phẩm
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
