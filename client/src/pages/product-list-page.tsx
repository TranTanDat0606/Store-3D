import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { SlidersHorizontal, Search, X, Loader2, ChevronDown, SearchX, FilterX } from 'lucide-react'
import { productApi, categoryApi } from '@/services'
import { ProductCard } from '@/components/product/product-card'
import { ProductGridSkeleton } from '@/components/product/product-card-skeleton'
import { Pagination } from '@/components/common/pagination'
import { EmptyState } from '@/components/common/empty-state'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import type { Category, PaginationMeta, Product } from '@/types'
import { useDebounce } from '@/hooks/useDebounce'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn, formatCurrency, calculateDiscountPercent, resolveImageUrl } from '@/lib'

/* Plan 3 T4 — sort labels verbatim from `.stitch/designs/plp.html` (l.245–250).
   "Liên quan nhất" omitted: the API has no relevance ranking (sort keys are
   newest/price/best-selling/rating only) — deviation logged in the T4 report. */
const SORT_OPTIONS = [
  { value: 'newest', label: 'Mới nhất ra lò' },
  { value: 'price-asc', label: 'Giá: Thấp đến cao' },
  { value: 'price-desc', label: 'Giá: Cao đến thấp' },
  { value: 'best-selling', label: 'Bán chạy nhất' },
  { value: 'rating', label: 'Đánh giá cao nhất' },
]


/* Plan 3 T5 — empty/search-state copy verbatim from
   `.stitch/designs/plp-search-states.html`: empty panel (l.560–561, 565, 578),
   search heading (l.179–182), result summary (l.201). The panel's annotation
   label "Ví dụ kịch bản tham chiếu" (l.559) is a design note, not UI copy. */
const EMPTY_TITLE = 'Không tìm thấy sản phẩm nào'
const EMPTY_DESC =
  'Thử từ khóa khác hoặc xóa bớt bộ lọc đang áp dụng để xem thêm sản phẩm.'
const SUGGESTIONS_LABEL = 'Gợi ý tìm kiếm phổ biến:'
const CLEAR_ALL_LABEL = 'Xóa bộ lọc & Xem tất cả sản phẩm'
/* Screen suggestion chips (l.567–571) — wired as `?search=` routes (existing
   endpoint), never as links to products that may not exist. */
const SEARCH_SUGGESTIONS = [
  'Tượng Thần Long',
  'Gundam RX-78-2',
  'Chùa Một Cột',
  'Kê tay bàn phím Voronoi',
  'Đèn mặt trăng',
] as const

/** Display bound for the dual range slider (UI clamp only, not business data). */
const PRICE_SLIDER_MAX = 20_000_000
const PRICE_STEP = 50_000

/** Figma PLP quick price tiers (`47:29851`) → existing `minPrice`/`maxPrice`. */
const PRICE_QUICK_RANGES: { label: string; min: string | null; max: string | null }[] = [
  { label: 'Dưới 100.000đ', min: null, max: '100000' },
  { label: '100.000 – 400.000đ', min: '100000', max: '400000' },
  { label: 'Trên 400.000đ', min: '400000', max: null },
]

const sliderPercent = (value: number) =>
  Math.min(100, Math.max(0, (value / PRICE_SLIDER_MAX) * 100))

/** Active-filter chip (screen l.272–283): rounded pill + per-chip remove. */
function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 font-medium text-primary">
      {label}
      {/* AC9 (#4): 12px X keeps its visual size; negative margins keep the chip's
          outer size identical while the hit area grows to 24×24 (WCAG 2.5.8). */}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Bỏ lọc: ${label}`}
        className="-my-1 -mr-1.5 inline-flex size-6 items-center justify-center"
      >
        <X className="size-3" />
      </button>
    </span>
  )
}

/** Sidebar filter group with the screen's collapsible header (l.305–308). */
function FilterGroup({
  title,
  collapsed,
  onToggle,
  children,
}: {
  title: string
  collapsed: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <div className="border-t border-[#E5E7EB] pt-5 first:border-t-0 first:pt-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!collapsed}
        className="mb-3 flex w-full items-center justify-between text-[14px] leading-5 font-bold text-[#111827]"
      >
        <span>{title}</span>
        <ChevronDown className={cn('size-4 text-[#9CA3AF] transition-transform', collapsed && '-rotate-90')} />
      </button>
      {!collapsed && children}
    </div>
  )
}

/** Horizontal result row used when searching — image left, info right. */
function SearchResultRow({ product }: { product: Product }) {
  const discountPercent = calculateDiscountPercent(product.originalPrice, product.salePrice)
  return (
    <div className="bg-card/60 hover:border-primary/40 flex flex-col gap-4 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-center">
      <Link
        to={`/san-pham/${product.slug}`}
        className="bg-muted relative flex aspect-square w-full shrink-0 items-center justify-center overflow-hidden rounded-xl sm:w-28 sm:aspect-square"
      >
        {product.images[0] ? (
          <img src={resolveImageUrl(product.images[0])} alt={product.name} loading="lazy" decoding="async" className="size-full object-contain" />
        ) : (
          <span className="text-muted-foreground text-xs">No image</span>
        )}
        {discountPercent > 0 && (
          <span className="bg-primary text-white absolute top-2 left-2 rounded-full px-2 py-0.5 text-xs font-bold shadow-sm">
            -{discountPercent}%
          </span>
        )}
      </Link>

      <div className="min-w-0 flex-1">
        <Link to={`/san-pham/${product.slug}`} className="hover:text-primary line-clamp-1 font-semibold">
          {product.name}
        </Link>
        {product.description && (
          <p className="text-muted-foreground mt-1 line-clamp-2 text-sm">{product.description}</p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-primary text-lg font-extrabold">{formatCurrency(product.salePrice)}</span>
          {discountPercent > 0 && (
            <span className="text-muted-foreground line-through">{formatCurrency(product.originalPrice)}</span>
          )}
          {product.stock > 0 && <span className="text-muted-foreground text-xs">Còn {product.stock}</span>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {product.stock <= 0 ? (
          <span className="text-destructive text-sm font-medium">Hết hàng</span>
        ) : (
          <Button asChild>
            <Link to={`/san-pham/${product.slug}`}>Xem sản phẩm</Link>
          </Button>
        )}
      </div>
    </div>
  )
}

export default function ProductListPage() {
  useDocumentTitle('Sản phẩm')
  const [searchParams, setSearchParams] = useSearchParams()
  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)

  const page = Number(searchParams.get('page') ?? 1)
  const search = searchParams.get('search') ?? ''
  const categorySlug = searchParams.get('categorySlug') ?? ''
  const featured = searchParams.get('featured') === 'true'
  const minPrice = searchParams.get('minPrice') ?? ''
  const maxPrice = searchParams.get('maxPrice') ?? ''
  const minRating = searchParams.get('minRating') ?? ''
  const sort = searchParams.get('sort') ?? 'newest'
  const bestSelling = sort === 'best-selling'

  const [searchInput, setSearchInput] = useState(search)
  const debouncedSearch = useDebounce(searchInput, 200)

  useEffect(() => {
    setSearchInput(search)
  }, [search])

  useEffect(() => {
    categoryApi.all().then(setCategories).catch(() => {})
  }, [])

  useEffect(() => {
    const timeout = setTimeout(() => {
      const params = new URLSearchParams(searchParams)
      const next = debouncedSearch.trim()
      const current = params.get('search') ?? ''
      // Only write when the search text actually changed; on first paint (F5)
      // this must NOT clobber other URL keys — `page` stays source of truth.
      if (next === current) return
      if (next) params.set('search', next)
      else params.delete('search')
      params.set('page', '1')
      setSearchParams(params, { replace: true })
    }, 0)
    return () => clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const params: Record<string, string | number | boolean> = { page, limit: 20 }
    if (search) params.search = search
    if (categorySlug) params.categorySlug = categorySlug
    if (featured) params.featured = true
    if (minPrice) params.minPrice = Number(minPrice)
    if (maxPrice) params.maxPrice = Number(maxPrice)
    if (minRating) params.minRating = Number(minRating)
    if (sort !== 'newest') params.sort = sort

    productApi
      .list(params)
      .then((res) => {
        if (cancelled) return
        setProducts(res.data)
        setMeta(res.pagination)
      })
      .catch(() => {
        if (cancelled) return
        setProducts([])
        setMeta(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [page, search, categorySlug, featured, minPrice, maxPrice, minRating, sort])

  const updateParams = (updates: Record<string, string | null>, options?: { keepPage?: boolean }) => {
    const params = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === '' || value === 'false') params.delete(key)
      else params.set(key, value)
    }
    if (!options?.keepPage) params.set('page', '1')
    setSearchParams(params)
  }

  const activeFilters = useMemo(() => {
    return [
      search,
      categorySlug,
      minPrice,
      maxPrice,
      minRating,
      featured ? 'featured' : '',
    ].filter((v) => v !== '' && v !== undefined).length
  }, [search, categorySlug, minPrice, maxPrice, minRating, featured])

  const clearAll = () => setSearchParams({})

  const currentCategory = categories.find((c) => c.slug === categorySlug)

  // Price range draft: seeded from the URL (source of truth) and re-synced
  // whenever the URL price keys change (chip removal, clear-all, reload).
  const [priceDraft, setPriceDraft] = useState(() => ({
    min: Number(minPrice) || 0,
    max: Number(maxPrice) || 0,
  }))
  useEffect(() => {
    setPriceDraft({ min: Number(minPrice) || 0, max: Number(maxPrice) || 0 })
  }, [minPrice, maxPrice])

  const applyPrice = () => {
    let { min, max } = priceDraft
    if (min > 0 && max > 0 && min > max) [min, max] = [max, min]
    setPriceDraft({ min, max })
    updateParams({
      minPrice: min > 0 ? String(min) : null,
      maxPrice: max > 0 ? String(max) : null,
    })
  }

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const toggleGroup = (key: string) => setCollapsed((s) => ({ ...s, [key]: !s[key] }))

  const filterGroups = (
    <div className="space-y-5">
      {/* Filter 1 — Figma PLP sidebar group "Chủ đề" (`47:29851`). Single-select:
          the API takes one `categorySlug`; counts omitted (no count data in API). */}
      <FilterGroup title="Chủ đề" collapsed={!!collapsed.category} onToggle={() => toggleGroup('category')}>
        <div className="space-y-3">
          <label className="group flex cursor-pointer items-center gap-2.5 text-[13px] leading-5">
            <input
              type="checkbox"
              checked={!categorySlug}
              onChange={() => updateParams({ categorySlug: null })}
              className="size-3.5 rounded-[3px] accent-primary"
            />
            <span className={cn('transition-colors group-hover:text-primary', !categorySlug ? 'font-semibold text-[#111827]' : 'text-[#4B5563]')}>
              Tất cả chủ đề
              {categories.length > 0 && <span className="ml-1 text-[#9CA3AF]">({categories.length})</span>}
            </span>
          </label>
          {categories.map((cat) => (
            <label key={cat._id} className="group flex cursor-pointer items-center gap-2.5 text-[13px] leading-5">
              <input
                type="checkbox"
                checked={categorySlug === cat.slug}
                onChange={() => updateParams({ categorySlug: categorySlug === cat.slug ? null : cat.slug })}
                className="size-3.5 rounded-[3px] accent-primary"
              />
              <span
                className={cn(
                  'transition-colors group-hover:text-primary',
                  categorySlug === cat.slug ? 'font-semibold text-[#111827]' : 'text-[#4B5563]',
                )}
              >
                {cat.name}
              </span>
            </label>
          ))}
        </div>
      </FilterGroup>


      {/* Filter 2 — Figma PLP sidebar "Khoảng giá" (`47:29851`): quick tiers
          wired to the existing URL params, plus the exact range inputs and
          dual-thumb slider kept from the previous screen. */}
      <FilterGroup title="Khoảng giá (VNĐ)" collapsed={!!collapsed.price} onToggle={() => toggleGroup('price')}>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {PRICE_QUICK_RANGES.map((range) => {
              const activeRange = minPrice === (range.min ?? '') && maxPrice === (range.max ?? '')
              return (
                <button
                  key={range.label}
                  type="button"
                  onClick={() => updateParams({ minPrice: range.min, maxPrice: range.max })}
                  className={cn(
                    'text-[12px] leading-5 transition-colors hover:text-primary',
                    activeRange ? 'font-semibold text-primary' : 'text-[#6B7280]',
                  )}
                >
                  {range.label}
                </button>
              )
            })}
          </div>

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              applyPrice()
            }}
          >
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="plp-min-price" className="mb-1 block text-[11px] text-[#6B7280]">
                  Từ giá
                </label>
                <Input
                  id="plp-min-price"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder="0"
                  value={priceDraft.min || ''}
                  onChange={(e) => setPriceDraft((d) => ({ ...d, min: Number(e.target.value) || 0 }))}
                  onBlur={applyPrice}
                  className="min-h-10 px-2.5 text-xs font-mono"
                />
              </div>
              <div>
                <label htmlFor="plp-max-price" className="mb-1 block text-[11px] text-[#6B7280]">
                  Đến giá
                </label>
                <Input
                  id="plp-max-price"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder="0"
                  value={priceDraft.max || ''}
                  onChange={(e) => setPriceDraft((d) => ({ ...d, max: Number(e.target.value) || 0 }))}
                  onBlur={applyPrice}
                  className="min-h-10 px-2.5 text-xs font-mono"
                />
              </div>
            </div>

          {/* Dual-thumb range bar (screen l.398–405). */}
          <div className="relative h-6" data-testid="price-range-slider">
            <div className="bg-muted absolute top-1/2 left-0 h-1 w-full -translate-y-1/2 rounded-full" />
            <div
              className="bg-primary absolute top-1/2 h-1 -translate-y-1/2 rounded-full"
              style={{ left: `${sliderPercent(priceDraft.min)}%`, right: `${100 - sliderPercent(priceDraft.max)}%` }}
            />
            <input
              type="range"
              aria-label="Giá tối thiểu"
              min={0}
              max={PRICE_SLIDER_MAX}
              step={PRICE_STEP}
              value={Math.min(priceDraft.min, PRICE_SLIDER_MAX)}
              onChange={(e) =>
                setPriceDraft((d) => ({
                  ...d,
                  min: Math.min(Number(e.target.value), d.max > 0 ? d.max : PRICE_SLIDER_MAX),
                }))
              }
              className={cn(
                'absolute inset-x-0 top-1/2 h-6 w-full -translate-y-1/2 appearance-none bg-transparent',
                'pointer-events-none',
                '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow',
                '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:bg-primary [&::-moz-range-thumb]:shadow',
              )}
            />
            <input
              type="range"
              aria-label="Giá tối đa"
              min={0}
              max={PRICE_SLIDER_MAX}
              step={PRICE_STEP}
              value={Math.min(priceDraft.max, PRICE_SLIDER_MAX)}
              onChange={(e) =>
                setPriceDraft((d) => ({ ...d, max: Math.max(Number(e.target.value), d.min) }))
              }
              className={cn(
                'absolute inset-x-0 top-1/2 h-6 w-full -translate-y-1/2 appearance-none bg-transparent',
                'pointer-events-none',
                '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow',
                '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:bg-primary [&::-moz-range-thumb]:shadow',
              )}
            />
          </div>
        </form>
        </div>
      </FilterGroup>

      {/* Panel actions (frame `47:29851`): red apply + red clear link. */}
      <div className="border-t border-[#E5E7EB] pt-5">
        <button
          type="button"
          onClick={applyPrice}
          className="h-11 w-full rounded-lg bg-primary text-[13px] font-semibold text-white transition-colors hover:bg-primary/90"
        >
          Áp dụng bộ lọc
        </button>
        <button
          type="button"
          onClick={clearAll}
          className="mt-4 text-[12px] font-semibold text-primary transition-colors hover:underline"
        >
          Xóa tất cả bộ lọc
        </button>
      </div>
    </div>
  )

  const filterHeader = (
    <div className="border-b border-[#E5E7EB] pb-4">
      <span className="text-[16px] leading-6 font-bold text-[#111827]">Bộ lọc</span>
    </div>
  )

  const priceChipLabel = `Khoảng giá: ${
    minPrice ? formatCurrency(Number(minPrice)) : '0đ'
  } - ${maxPrice ? formatCurrency(Number(maxPrice)) : 'Không giới hạn'}`

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-10 lg:py-9">
      {/* Breadcrumb — frame `47:29851` */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[13px] leading-5">
        <Link to="/" className="text-[#6B7280] transition-colors hover:text-primary">
          Trang chủ
        </Link>
        <span className="text-[#D1D5DB]">/</span>
        <Link to="/san-pham" className="text-[#6B7280] transition-colors hover:text-primary">
          Cửa hàng
        </Link>
        <span className="text-[#D1D5DB]">/</span>
        <span className="text-[#111827]">
          {search ? `Tìm kiếm: ${search}` : (currentCategory?.name ?? 'Tất cả sản phẩm')}
        </span>
      </nav>

      <div className="mt-3">
        <h1 className="text-[28px] leading-9 font-bold text-[#111827] sm:text-[34px] sm:leading-[42px] lg:text-[31px] lg:leading-[38px]">
          {/* Plan 3 T5 — search heading verbatim per plp-search-states l.179–182;
              Plan 3 T3: `featured` = cờ admin-curated (không phải đơn hàng thật) →
              không được ghi nhãn "bán chạy"; best-selling mới là bán chạy. */}
          {search ? (
            <>
              Kết quả tìm kiếm cho <span className="text-primary">&quot;{search}&quot;</span>
              {meta && (
                <span className="ml-2 text-base font-normal text-muted-foreground">
                  ({meta.total} sản phẩm)
                </span>
              )}
            </>
          ) : currentCategory ? (
            currentCategory.name
          ) : featured ? (
            'Sản phẩm nổi bật'
          ) : bestSelling ? (
            'Sản phẩm bán chạy'
          ) : (
            'Khám phá bộ sưu tập'
          )}
        </h1>
        <p className="mt-2 text-[14px] leading-6 text-[#6B7280]">
          Tìm bộ mô hình tiếp theo cho thế giới của bạn.
        </p>
      </div>

      {/* Search bar — frame `47:29851`: full-width field + red submit. Typing
          still syncs `?search=` through the existing debounced effect; the
          submit button commits immediately. */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          updateParams({ search: searchInput.trim() || null })
        }}
        className="mt-6 flex flex-col gap-3 sm:flex-row"
      >
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#9CA3AF]" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm tên sản phẩm, chủ đề hoặc mã sản phẩm"
              aria-label="Tìm tên sản phẩm, chủ đề hoặc mã sản phẩm"
              className="h-12 rounded-lg border-[#E5E7EB] bg-white pr-10 pl-11 text-[14px] lg:h-11"
            />
            {searchInput && (
              <div className="absolute top-1/2 right-3 -translate-y-1/2">
                {searchInput !== debouncedSearch ? (
                  <Loader2 className="text-muted-foreground size-4 animate-spin" />
                ) : (
                  <button
                    onClick={() => setSearchInput('')}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label="Xóa tìm kiếm"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            )}
          </div>

        <button
          type="submit"
          className="h-12 shrink-0 rounded-lg bg-primary px-8 text-[14px] font-semibold text-white transition-colors hover:bg-primary/90 lg:h-11"
        >
          Tìm kiếm
        </button>
      </form>

      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-7">
        {/* Sidebar — frame `47:29851`: sticky white filter panel. */}
        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <div className="space-y-5 rounded-xl border border-[#E5E7EB] bg-white p-5">
            {filterHeader}
            {filterGroups}
          </div>
        </aside>

        {/* Results */}
        <section className="min-w-0">
          {/* Result summary (left) + sort (right) — frame `47:29851`. */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] leading-5">
              <span className="font-semibold text-[#111827]">{meta?.total ?? products.length} sản phẩm</span>
              <span className="text-[#6B7280]">
                {' · '}
                {search ? `Kết quả cho “${search}”` : (currentCategory?.name ?? 'Tất cả chủ đề')}
              </span>
            </p>

            <div className="flex items-center gap-3">
            <Select value={sort} onValueChange={(v) => updateParams({ sort: v })}>
              <SelectTrigger className="h-10 w-[190px] rounded-lg border-[#E5E7EB] text-[13px]" aria-label="Sắp xếp">
                <SelectValue placeholder="Sắp xếp" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Mobile filter drawer (no mobile PLP frame; sidebar collapses
                below lg into the existing Sheet overlay pattern). */}
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" className="lg:hidden">
                  <SlidersHorizontal className="size-4" />
                  Lọc
                </Button>
              </SheetTrigger>
              <SheetContent side="left">
                <SheetHeader>
                  <SheetTitle className="flex items-center gap-2">
                    <SlidersHorizontal className="size-4 text-primary" />
                    Bộ lọc
                  </SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto px-4 pb-6">{filterGroups}</div>
              </SheetContent>
            </Sheet>
            </div>
          </div>

          {/* Active filter chips (kept — they surface the real URL state). */}
          {activeFilters > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="mr-1 font-medium text-[#6B7280]">Bộ lọc đang bật:</span>
            {search && <FilterChip label={`Tìm kiếm: ${search}`} onRemove={() => updateParams({ search: null })} />}
            {featured && <FilterChip label="Nổi bật" onRemove={() => updateParams({ featured: null })} />}
            {categorySlug && (
              <FilterChip
                label={`Danh mục: ${currentCategory?.name ?? categorySlug}`}
                onRemove={() => updateParams({ categorySlug: null })}
              />
            )}
            {(minPrice || maxPrice) && (
              <FilterChip
                label={priceChipLabel}
                onRemove={() => updateParams({ minPrice: null, maxPrice: null })}
              />
            )}
            {minRating && (
              <FilterChip
                label={`Đánh giá từ ${minRating} sao`}
                onRemove={() => updateParams({ minRating: null })}
              />
            )}
            <button
              type="button"
              onClick={clearAll}
              className="ml-2 font-medium text-[#6B7280] underline transition-colors hover:text-primary"
            >
              Xóa tất cả bộ lọc
            </button>
            </div>
          )}

          <div className="mt-5">
          {loading ? (
            <ProductGridSkeleton
              count={10}
              className="md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
            />
          ) : products.length === 0 ? (
            /* Plan 3 T5 — screen empty panel (l.552–582). Search vs filtered
               mismatch share the screen's single copy variant; the suggestion
               chips + "Xóa bộ lọc & Xem tất cả sản phẩm" action come verbatim
               from the panel, the clear action is omitted only when no filter
               is active (nothing to clear). */
            <EmptyState
              title={EMPTY_TITLE}
              description={EMPTY_DESC}
              icon={<SearchX className="size-7" />}
              action={
                <div className="flex flex-col items-center gap-4">
                  <div className="space-y-2">
                    <p className="text-muted-foreground text-[11px]">{SUGGESTIONS_LABEL}</p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {SEARCH_SUGGESTIONS.map((term) => (
                        <Link
                          key={term}
                          to={`/san-pham?search=${encodeURIComponent(term)}`}
                          className="border-border hover:border-primary hover:text-primary rounded-full border px-2.5 py-1 text-xs transition-colors"
                        >
                          {term}
                        </Link>
                      ))}
                    </div>
                  </div>
                  {activeFilters > 0 && (
                    <Button variant="outline" onClick={clearAll} className="border-primary text-primary hover:bg-primary/10">
                      <FilterX className="size-4" />
                      {CLEAR_ALL_LABEL}
                    </Button>
                  )}
                </div>
              }
            />
          ) : (
            <>
              {search ? (
                <div className="flex flex-col gap-4">
                  {products.map((product) => (
                    <SearchResultRow key={product._id} product={product} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 xl:gap-5 2xl:grid-cols-5">
                  {products.map((product, i) => (
                    <ProductCard key={product._id} product={product} index={i} variant="tile" />
                  ))}
                </div>
              )}
            </>
          )}
          </div>

          {meta && (
            <Pagination
              meta={meta}
              onPageChange={(p) => updateParams({ page: String(p) }, { keepPage: true })}
              summary={`Hiển thị ${
                meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1
              }-${Math.min(meta.page * meta.limit, meta.total)} trên ${meta.total} sản phẩm`}
            />
          )}
        </section>
      </div>
    </div>
  )
}
