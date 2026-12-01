import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  Box,
  Eye,
  ImageOff,
  LayoutGrid,
  Pencil,
  Plus,
  Search,
  SearchX,
  Table2,
} from 'lucide-react'
import { productApi, categoryApi } from '@/services'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Pagination } from '@/components/common/pagination'
import { formatCurrency, resolveImageUrl } from '@/lib'
import { cn } from '@/lib/utils'
import type { Category, PaginationMeta, Product, ProductStatus } from '@/types'

/**
 * Admin product list rebuilt to the Figma frame `36:14815 — 3D RUBY — Sản phẩm`.
 *
 * Layout: page header + red "Thêm sản phẩm", four KPI cards (Tổng sản phẩm /
 * Đang bán / Sắp hết / Hết hàng), then the list panel (status tabs, filter bar,
 * product table, pagination footer) and two summary cards (category
 * distribution + stock readiness).
 *
 * Data logic is unchanged: `productApi.list` with page/search/category/status/
 * minPrice/maxPrice/material/sort, per-status `pagination.total` counts,
 * `categoryApi.all()` for the filter and distribution card, and the quick-view
 * dialog. Slots with no endpoint stay omitted (per the established ledger):
 * inventory value, bulk select/duplicate/SKU, product export/import, AR
 * preview, per-row delete.
 */

/** Chip/row status presentation. Labels unchanged (imported by `product-edit-page.tsx`). */
export const PRODUCT_STATUS_META: Record<ProductStatus, { label: string; className: string }> = {
  active: { label: 'Đang bán', className: 'border-transparent bg-[#DCFCE7] text-[#15803D]' },
  inactive: { label: 'Tạm ẩn', className: 'border-transparent bg-[#F3F4F6] text-gray-600' },
  'out-of-stock': { label: 'Hết hàng', className: 'border-transparent bg-[#FEE2E2] text-[#B91C1C]' },
}

const PRICE_RANGES = [
  { label: 'Tất cả mức giá', min: undefined, max: undefined },
  { label: 'Dưới 500.000 ₫', min: undefined, max: 500000 },
  { label: '500.000 – 1.000.000 ₫', min: 500000, max: 1000000 },
  { label: '1.000.000 – 3.000.000 ₫', min: 1000000, max: 3000000 },
  { label: 'Trên 3.000.000 ₫', min: 3000000, max: undefined },
] as const

/** Screen status chips → real `status` query values (counts = per-status `pagination.total`). */
const STATUS_TABS = [
  { value: '', label: 'Tất cả sản phẩm' },
  { value: 'active', label: 'Đang bán' },
  { value: 'out-of-stock', label: 'Hết hàng' },
  { value: 'inactive', label: 'Tạm ẩn' },
] as const

/** Screen sort options → server-supported keys only (FRIENDLY_SORT + best-selling + sanitized `stock`). */
const SORT_OPTIONS = [
  { value: '', label: 'Mới nhất' },
  { value: 'best-selling', label: 'Bán chạy nhất' },
  { value: 'stock', label: 'Tồn kho thấp nhất' },
  { value: 'price-asc', label: 'Giá: Thấp đến Cao' },
  { value: 'price-desc', label: 'Giá: Cao đến Thấp' },
] as const

/** Material filter = server enum labels verbatim. */
const MATERIAL_OPTIONS = ['PLA', 'PETG', 'ABS', 'Resin'] as const

/** Honest threshold labels on the real `stock` value (no fabricated percentage bar). */
function stockTone(stock: number): { label: string; className: string } {
  if (stock <= 0) return { label: 'Cần in gấp', className: 'text-destructive' }
  if (stock <= 10) return { label: 'Sắp hết', className: 'text-[#B45309]' }
  return { label: 'Dồi dào', className: 'text-[#15803D]' }
}

interface Stats {
  total: number
  active: number
  lowStock: number
  totalStock: number
  outOfStock: number
  inactive: number
}

function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#F1F2F4]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4 lg:px-6">
          <Skeleton className="size-12 shrink-0 rounded-lg bg-[#E5E7EB]" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-48 bg-[#E5E7EB]" />
            <Skeleton className="h-3 w-32 bg-[#E5E7EB]" />
          </div>
          <Skeleton className="hidden h-4 w-24 bg-[#E5E7EB] sm:block" />
          <Skeleton className="h-5 w-20 rounded-full bg-[#E5E7EB]" />
        </div>
      ))}
    </div>
  )
}

export default function AdminProductsPage() {
  useDocumentTitle('Quản lý sản phẩm')
  const navigate = useNavigate()
  const [products, setProducts] = useState<Product[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [statsLoading, setStatsLoading] = useState(true)
  const [stats, setStats] = useState<Stats>({ total: 0, active: 0, lowStock: 0, totalStock: 0, outOfStock: 0, inactive: 0 })
  const [categories, setCategories] = useState<Category[]>([])
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [priceRange, setPriceRange] = useState('')
  const [material, setMaterial] = useState('')
  const [sort, setSort] = useState('')
  /** Screen "Chế độ xem" toggle (table/grid) — client presentation of the SAME loaded rows. */
  const [view, setView] = useState<'table' | 'grid'>('table')
  const [refreshKey] = useState(0)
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
      productApi.list({ limit: 1, status: 'inactive' }),
    ])
      .then(([all, activeRes, activeSample, outOfStockRes, cats, inactiveRes]) => {
        if (cancelled) return
        const lowStock = activeSample.data.filter((p) => p.stock > 0 && p.stock <= 10).length
        const totalStock = activeSample.data.reduce((sum, p) => sum + (p.stock ?? 0), 0)
        setStats({
          total: all.pagination.total,
          active: activeRes.pagination.total,
          lowStock,
          totalStock,
          outOfStock: outOfStockRes.pagination.total,
          inactive: inactiveRes.pagination.total,
        })
        setCategories(cats)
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

  const distribution = useMemo(() => {
    const withCount = categories.filter((c) => (c.productCount ?? 0) > 0)
    const max = withCount.reduce((m, c) => Math.max(m, c.productCount ?? 0), 0)
    return { rows: [...withCount].sort((a, b) => (b.productCount ?? 0) - (a.productCount ?? 0)).slice(0, 5), max }
  }, [categories])

  const renderActions = (product: Product) => (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => setPreview(product)}
        aria-label="Xem nhanh"
        title="Xem nhanh"
        className="inline-flex size-9 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
      >
        <Eye className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => navigate(`/admin/san-pham/${product._id}`)}
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] font-semibold text-primary transition-colors hover:bg-primary/5"
      >
        <Pencil className="size-3.5" aria-hidden="true" />
        Sửa
      </button>
    </div>
  )

  return (
    <div className="space-y-6">
      {/* ==================== PAGE HEADER ==================== */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-[#111827] lg:text-[30px]">
            Quản lý sản phẩm
          </h1>
          <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">
            Quản lý danh mục, giá bán và tình trạng của các mẫu mô hình.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/admin/san-pham/new')}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-[#DC2626] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#B91C1C]"
        >
          <Plus className="size-4" aria-hidden="true" />
          Thêm sản phẩm
        </button>
      </div>

      {/* ==================== KPI CARDS ==================== */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {statsLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[128px] rounded-xl bg-[#E5E7EB]" />
          ))
        ) : (
          <>
            <KpiCard label="Tổng sản phẩm" value={stats.total} note={`${categories.length} chủ đề trong danh mục`} />
            <KpiCard label="Đang bán" value={stats.active} note="Hiển thị trên cửa hàng" />
            <KpiCard label="Tổng tồn kho" value={stats.totalStock} note={`${stats.lowStock} sản phẩm sắp hết hàng`} />
            <KpiCard label="Hết hàng" value={stats.outOfStock} note="Tất cả sản phẩm cần bổ sung" />
          </>
        )}
      </section>

      {/* ==================== LIST PANEL ==================== */}
      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        {/* Status tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-5 lg:px-6">
          <div className="flex flex-wrap items-center gap-6" role="group" aria-label="Lọc theo trạng thái">
            {STATUS_TABS.map((tab) => {
              const active = status === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatus(tab.value)}
                  aria-pressed={active}
                  className={cn(
                    '-mb-px inline-flex min-h-12 items-center gap-1.5 border-b-2 text-[13px] transition-colors',
                    active
                      ? 'border-primary font-semibold text-[#111827]'
                      : 'border-transparent text-gray-500 hover:text-[#111827]',
                  )}
                >
                  {tab.label}
                  <span className={cn('tabular-nums', active ? 'text-gray-500' : 'text-gray-400')}>
                    ({statsLoading ? '…' : chipCount(tab.value)})
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1 pb-1">
            <span className="mr-1 text-[11px] text-gray-400">Chế độ xem:</span>
            <button
              type="button"
              onClick={() => setView('table')}
              aria-label="Chế độ bảng chi tiết"
              aria-pressed={view === 'table'}
              className={cn(
                'inline-flex size-8 items-center justify-center rounded-md transition-colors',
                view === 'table' ? 'bg-[#F3F4F6] text-[#111827]' : 'text-gray-400 hover:bg-[#F9FAFB]',
              )}
            >
              <Table2 className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('grid')}
              aria-label="Chế độ lưới ảnh thẻ"
              aria-pressed={view === 'grid'}
              className={cn(
                'inline-flex size-8 items-center justify-center rounded-md transition-colors',
                view === 'grid' ? 'bg-[#F3F4F6] text-[#111827]' : 'text-gray-400 hover:bg-[#F9FAFB]',
              )}
            >
              <LayoutGrid className="size-4" />
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex flex-col gap-2.5 border-b border-[#E5E7EB] bg-[#FAFAFB] p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:min-w-[240px]">
            <Search
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên sản phẩm..."
              aria-label="Tìm tên sản phẩm"
              className="h-10 rounded-lg border-[#E5E7EB] bg-white pl-9 text-[13px] shadow-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-10 min-w-[150px] rounded-lg border-[#E5E7EB] bg-white text-[13px] shadow-none">
                <SelectValue placeholder="Tất cả chủ đề" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Tất cả chủ đề</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={material} onValueChange={setMaterial}>
              <SelectTrigger className="h-10 min-w-[130px] rounded-lg border-[#E5E7EB] bg-white text-[13px] shadow-none">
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
              <SelectTrigger className="h-10 min-w-[150px] rounded-lg border-[#E5E7EB] bg-white text-[13px] shadow-none">
                <SelectValue placeholder="Khoảng giá" />
              </SelectTrigger>
              <SelectContent>
                {PRICE_RANGES.map((r) => (
                  <SelectItem key={r.label} value={r.label}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="h-10 min-w-[150px] rounded-lg border-[#E5E7EB] bg-white text-[13px] shadow-none">
                <SelectValue placeholder="Sắp xếp" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className="inline-flex h-10 items-center rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-gray-600 transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              Đặt lại
            </button>
          </div>
        </div>

        {loading ? (
          <TableSkeleton />
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-[#F3F4F6]">
              <SearchX className="size-7 text-gray-400" aria-hidden="true" />
            </div>
            <div>
              <p className="font-semibold text-[#111827]">Không tìm thấy sản phẩm</p>
              <p className="mt-1 text-sm text-gray-500">Thử thay đổi từ khóa hoặc bộ lọc của bạn.</p>
            </div>
            <Button variant="outline" size="sm" onClick={resetFilters} className="mt-1 min-h-11">
              Xóa bộ lọc
            </Button>
          </div>
        ) : view === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F9FAFB] text-[10px] font-semibold tracking-[0.1em] text-gray-500 uppercase">
                  <th scope="col" className="py-3 pr-4 pl-5 font-semibold lg:pl-6">Sản phẩm</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Chủ đề</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Giá bán</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Tồn kho</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th scope="col" className="py-3 pr-5 pl-4 text-right font-semibold lg:pr-6">Tác vụ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F4]">
                {products.map((product) => {
                  const statusMeta = PRODUCT_STATUS_META[product.status]
                  const categoryName = typeof product.category === 'object' ? product.category.name : ''
                  const tone = stockTone(product.stock)
                  return (
                    <tr key={product._id} className="transition-colors hover:bg-[#FAFAFA]">
                      <td className="py-3.5 pr-4 pl-5 lg:pl-6">
                        <div className="flex items-center gap-3">
                          <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#E5E7EB] bg-[#F6F7F8]">
                            {product.images[0] ? (
                              <img
                                src={resolveImageUrl(product.images[0])}
                                alt={product.name}
                                loading="lazy"
                                className="size-full object-cover"
                              />
                            ) : (
                              <ImageOff className="size-5 text-gray-300" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <Link
                              to={`/admin/san-pham/${product._id}`}
                              className="line-clamp-1 font-semibold text-[#111827] transition-colors hover:text-primary"
                            >
                              {product.name}
                            </Link>
                            <p className="mt-0.5 truncate text-[11px] text-gray-400">
                              {product.material} · {product.printerType}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-gray-600">{categoryName || '—'}</td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#111827] tabular-nums">
                        {formatCurrency(product.salePrice)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span className="block text-[#111827] tabular-nums">{product.stock}</span>
                        <span className={cn('block text-[10px]', tone.className)}>{tone.label}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={cn('inline-flex rounded px-2 py-1 text-[11px] font-semibold', statusMeta.className)}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 pr-5 pl-4 text-right lg:pr-6">{renderActions(product)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {products.map((product) => {
              const statusMeta = PRODUCT_STATUS_META[product.status]
              const categoryName = typeof product.category === 'object' ? product.category.name : ''
              const tone = stockTone(product.stock)
              return (
                <div
                  key={product._id}
                  className="group flex flex-col overflow-hidden rounded-lg border border-[#E5E7EB] bg-white transition-colors hover:border-[#d1d5db]"
                >
                  <div className="relative aspect-[4/3] bg-[#F6F7F8]">
                    {product.images[0] ? (
                      <img
                        src={resolveImageUrl(product.images[0])}
                        alt={product.name}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <ImageOff className="size-7 text-gray-300" aria-hidden="true" />
                      </div>
                    )}
                    <span className="absolute top-2 right-2">
                      <span className={cn('inline-flex rounded px-2 py-1 text-[10px] font-semibold', statusMeta.className)}>
                        {statusMeta.label}
                      </span>
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
                    <div className="min-w-0">
                      <Link
                        to={`/admin/san-pham/${product._id}`}
                        className="line-clamp-1 text-[13px] font-semibold text-[#111827] transition-colors hover:text-primary"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-0.5 truncate text-[11px] text-gray-400">
                        {categoryName || '—'} · {product.material}
                      </p>
                    </div>
                    <div className="mt-auto flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#111827] tabular-nums">
                          {formatCurrency(product.salePrice)}
                        </p>
                        <p className={cn('text-[11px]', tone.className)}>
                          {product.stock} · {tone.label}
                        </p>
                      </div>
                      {renderActions(product)}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination footer */}
        {meta && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E5E7EB] px-5 py-4 sm:flex-row lg:px-6">
            <p className="text-[12px] text-gray-500">
              Hiển thị {firstItem}–{lastItem} trên {meta.total} sản phẩm
            </p>
            {meta.totalPages > 1 && <Pagination meta={meta} onPageChange={setPage} />}
          </div>
        )}
      </div>

      {/* ==================== SUMMARY CARDS ==================== */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:p-6">
          <h2 className="text-[16px] leading-6 font-bold text-[#111827]">Phân bổ theo chủ đề</h2>
          {distribution.rows.length === 0 ? (
            <p className="mt-4 text-[13px] text-gray-500">Chưa có chủ đề nào có sản phẩm.</p>
          ) : (
            <ul className="mt-5 space-y-4">
              {distribution.rows.map((c) => {
                const count = c.productCount ?? 0
                const width = distribution.max > 0 ? (count / distribution.max) * 100 : 0
                return (
                  <li key={c._id} className="flex items-center gap-4 text-[13px]">
                    <span className="w-32 shrink-0 truncate text-gray-600">{c.name}</span>
                    <span className="hidden flex-1 sm:block" aria-hidden="true">
                      <span className="block h-[3px] w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                        <span className="block h-full rounded-full bg-primary/40" style={{ width: `${width}%` }} />
                      </span>
                    </span>
                    <span className="ml-auto shrink-0 text-gray-500 tabular-nums">{count} sản phẩm</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:p-6">
          <h2 className="flex items-center gap-2 text-[16px] leading-6 font-bold text-[#111827]">
            <span className="flex size-6 items-center justify-center rounded-md bg-[#DCFCE7] text-[#15803D]">
              <Box className="size-3.5" aria-hidden="true" />
            </span>
            Tồn kho sẵn sàng
          </h2>
          <p className="mt-4 text-[13px] leading-relaxed text-gray-600">
            {stats.active > 0
              ? `Cả ${stats.active} sản phẩm đang bán đều hiển thị trên cửa hàng.`
              : 'Chưa có sản phẩm nào đang bán.'}
            {stats.lowStock > 0
              ? ` ${stats.lowStock} sản phẩm sắp hết hàng cần bổ sung.`
              : ' Không có sản phẩm nào sắp hết hàng.'}
          </p>
          <p className="mt-6 flex items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4 text-[11px] text-gray-400">
            <span>Số liệu tồn kho hiện tại</span>
            <span className="font-medium text-gray-600">
              {stats.total} sản phẩm · {stats.outOfStock} hết hàng
            </span>
          </p>
        </div>
      </section>

      {/* Quick-view preview dialog (legacy functionality preserved). */}
      <Dialog open={preview !== null} onOpenChange={(open) => { if (!open) setPreview(null) }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{preview?.name}</DialogTitle>
          </DialogHeader>
          {preview && (
            <div className="grid gap-4 sm:grid-cols-2">
              <img
                src={resolveImageUrl(preview.images[0] ?? '')}
                alt={preview.name}
                className="aspect-square w-full rounded-xl border border-[#E5E7EB] object-contain"
              />
              <div className="space-y-3 text-sm text-gray-600">
                <p>
                  <span className="text-gray-400">Danh mục: </span>
                  {typeof preview.category === 'object' ? preview.category.name : '—'}
                </p>
                <p>
                  <span className="text-gray-400">Chất liệu: </span>{preview.material} · {preview.printerType}
                </p>
                <p>
                  <span className="text-gray-400">Kích thước: </span>{preview.size || '—'}
                </p>
                <p>
                  <span className="text-gray-400">Tồn kho: </span>{preview.stock}
                </p>
                <p>
                  <span className="text-gray-400">Giá bán: </span>
                  <span className="font-semibold text-primary">{formatCurrency(preview.salePrice)}</span>
                </p>
                {preview.originalPrice > preview.salePrice && (
                  <p>
                    <span className="text-gray-400">Giá gốc: </span>
                    <span className="line-through">{formatCurrency(preview.originalPrice)}</span>
                  </p>
                )}
                <p className="text-gray-400">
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

function KpiCard({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
      <span className="text-[12px] leading-5 font-medium text-[#6B7280]">{label}</span>
      <p className="mt-3 text-[21px] leading-none font-bold tracking-tight text-[#111827] tabular-nums sm:text-[26px]">
        {value.toLocaleString('vi-VN')}
      </p>
      <p className="mt-4 border-t border-[#E5E7EB] pt-3 text-[11px] leading-4 text-[#6B7280] sm:text-[11.5px]">{note}</p>
    </div>
  )
}
