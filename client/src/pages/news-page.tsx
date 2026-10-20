import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Box,
  CalendarDays,
  Clock,
  MessageCircle,
  Newspaper,
  Search,
  Star,
  User,
} from 'lucide-react'
import { newsApi } from '@/services'
import { Breadcrumb } from '@/components/common/breadcrumb'
import { Pagination } from '@/components/common/pagination'
import { EmptyState } from '@/components/common/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn, formatDate, resolveImageUrl } from '@/lib'
import type { News, PaginationMeta } from '@/types'

/**
 * Trang danh sách Tin tức — rebuild theo màn hình `.stitch/designs/news.html`
 * (Plan 5 T1).
 *
 * PRESERVED (logic byte-equivalent): fetch list `newsApi.list` với
 * `{page, limit:9}` + `category` (URL params `page`/`category` như cũ),
 * `newsApi.categories()` chips, đích điều hướng `/tin-tuc/:slug`, skeleton,
 * EmptyState. Search `search` là param BỔ SUNG — server đã hỗ trợ sẵn
 * (`newsQuerySchema` server/src/validators/news.ts:18; searchFields
 * title+excerpt server/src/services/newsService.ts:26) nhưng client cũ không
 * gửi (survey §2).
 *
 * Omissions trung thực (decision #4/#5 — không có field server, JSDoc tại
 * vị trí render):
 * - Sort toggle "Sắp xếp mới nhất" (news.html:201): server sort cố định
 *   `-publishedAt -createdAt` (newsService.ts:29), không có param sort → omit.
 * - Count badge trên category chips (42/18/9/7/8, news.html:213-233): không có
 *   endpoint đếm per-category → omit. Counter "Hiển thị X / Y bài viết" dùng
 *   `meta.total` (client-only, honest — survey §6.4).
 * - Hero badge thứ 2 "Dự án tiêu biểu" (news.html:250): không có flag curated
 *   trên News (server/src/models/News.ts:8-20) → omit.
 * - Hero tags #Resin16K… (news.html:279-283): không có tags field (decision #4) → omit.
 * - Hero role subtitle "Trưởng bộ phận Chế tác STORE 3D" (news.html:293): không
 *   có role field → omit (author = field thật, server/src/models/News.ts:55-59).
 * - CTA band "— tư vấn miễn phí" (news.html:587): claim miễn phí cùng lớp với
 *   "Miễn phí 100%" bị omit (decision #5, AC6 zero-fabrication) → giữ phần
 *   còn lại verbatim.
 *
 * Client-derived presentation (không bịa dữ liệu — tính từ data thật):
 * - Read-time "N phút đọc": KHÔNG có read-time field; tính 200 từ/phút từ
 *   `content` thật (estimateReadMinutes) — đồng nhất hero + card.
 * - Badge "Tâm điểm tháng {M}": tháng lấy từ `publishedAt` thật của lead
 *   article (không có "featured" flag — survey §6.4).
 */

const CATEGORY_LABELS: Record<string, string> = {
  '3d-printing': 'In 3D',
  fdm: 'FDM',
  resin: 'Resin/SLA',
  filament: 'Filament',
  tips: 'Tips & Tricks',
  general: 'Tin tức',
}

const WORDS_PER_MINUTE = 200

/**
 * Read-time = client-derived presentation (200 từ/phút trên content đã bỏ HTML).
 * Guard: content rỗng (hoặc chỉ còn HTML sau strip) → trả về 0, và cả 2 render
 * site (hero + card) bỏ qua chip read-time — không hiển thị "1 phút đọc" giả
 * cho bài trống.
 */
function estimateReadMinutes(content?: string): number {
  const text = (content ?? '').replace(/<[^>]*>/g, ' ')
  const words = text.split(/\s+/).filter(Boolean).length
  if (words === 0) return 0
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE))
}

/** Tối đa 2 chữ cái đầu từ — thay cho avatar (không có author photo, survey §6.6). */
function authorInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
}

export default function NewsPage() {
  useDocumentTitle('Tin tức')

  const [searchParams, setSearchParams] = useSearchParams()
  const [news, setNews] = useState<News[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') ?? '')

  const page = Number(searchParams.get('page') ?? 1)
  const category = searchParams.get('category') ?? ''
  const search = searchParams.get('search') ?? ''

  // Chips lấy từ `GET /news/categories` (newsApi.categories()) per Plan 5 T1.
  // DIVERGENCE (review note): label trên design ("Cẩm nang in 3D"…) KHÁC giá
  // trị category server ('3d-printing', 'resin'…) → map qua CATEGORY_LABELS,
  // thiếu label → hiển thị raw value (không bịa label mới).
  useEffect(() => {
    newsApi.categories().then(setCategories).catch(() => {})
  }, [])

  // Fetch logic PRESERVED (`{page, limit:9}` + `category`); `search` = additive
  // param mới (đã server-hỗ trợ, xem JSDoc đầu file).
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const params: { page: number; limit: number; category?: string; search?: string } = {
      page,
      limit: 9,
    }
    if (category) params.category = category
    if (search) params.search = search

    newsApi
      .list(params)
      .then((res) => {
        if (!cancelled) {
          setNews(res.data)
          setMeta(res.pagination)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNews([])
          setMeta(null)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [page, category, search])

  const updateParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === '') params.delete(key)
      else params.set(key, value)
    }
    // Filter/search đổi → về trang 1; pagination tự set `page` nên không reset.
    // (Legacy bug Plan 5 T1: `page` luôn bị reset về '1' vô điều kiện →
    // bấm số trang không bao giờ chuyển trang — fix tại đây.)
    if (!('page' in updates)) params.set('page', '1')
    setSearchParams(params)
  }

  // URL → input sync (back/forward navigation).
  useEffect(() => {
    setSearchInput(search)
  }, [search])

  // Debounce 350ms zero-dep → ghi `search` vào URL (page reset qua updateParams).
  useEffect(() => {
    if (searchInput === search) return
    const timer = window.setTimeout(() => {
      updateParams({ search: searchInput.trim() || null })
    }, 350)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput, search])

  const lead = news[0]
  const grid = news.slice(1)

  return (
    <div className="relative min-h-screen">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumb className="mb-6" items={[{ label: 'Tin tức & Cẩm nang 3D' }]} />

        {/* 1. Page header (news.html:182-205) — verbatim copy */}
        <section className="mb-10 border-b border-border/60 pb-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="border-primary/30 bg-primary/10 text-primary mb-3 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-wider uppercase">
                <span className="bg-primary size-1.5 animate-pulse rounded-full" />
                KIẾN THỨC &amp; XU HƯỚNG
              </div>
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                Góc 3D &amp;{' '}
                <span className="from-primary via-primary to-accent bg-gradient-to-r bg-clip-text text-transparent">
                  Tin tức sáng tạo
                </span>
              </h1>
              <p className="text-muted-foreground mt-3 text-sm leading-relaxed md:text-base">
                Khám phá quy trình chế tác mô hình resin 8K, công nghệ in FDM tiên tiến, hậu
                trường nghệ nhân và cảm hứng setup bàn làm việc từ cộng đồng STORE 3D.
              </p>
            </div>
            {/* Quick search — WIRE tới server `search` param (PRESERVED fetch,
                param additive). Sort toggle "Sắp xếp mới nhất" OMIT (JSDoc đầu file). */}
            <div className="relative w-full shrink-0 sm:w-72">
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden="true" focusable="false" />
              <Input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm theo từ khóa, kỹ thuật..."
                aria-label="Tìm theo từ khóa, kỹ thuật..."
                className="rounded-xl pr-4 pl-9 min-h-11"
              />
            </div>
          </div>
        </section>

        {/* 2. Category chips (news.html:208-236) — server categories +
            "Tất cả" reset verbatim; per-chip counts OMIT (JSDoc đầu file).
            A11y: chips = toggle filters → `role="group"` container +
            `aria-pressed` (state trước đây chỉ visual). */}
        {categories.length > 0 && (
          <section className="mb-10">
            <div
              role="group"
              aria-label="Danh mục tin tức"
              className="scrollbar-none flex items-center gap-3 overflow-x-auto pb-2"
            >
              <button
                onClick={() => updateParams({ category: null })}
                aria-pressed={!category}
                className={cn(
                  'flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-all active:scale-95',
                  !category
                    ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
                    : 'border-border/60 bg-card text-muted-foreground hover:border-primary/50 hover:text-primary border'
                )}
              >
                Tất cả
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => updateParams({ category: cat === category ? null : cat })}
                  aria-pressed={category === cat}
                  className={cn(
                    'flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-medium transition-all active:scale-95',
                    category === cat
                      ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20 font-bold'
                      : 'border-border/60 bg-card text-muted-foreground hover:border-primary/50 hover:text-primary border'
                  )}
                >
                  {CATEGORY_LABELS[cat] ?? cat}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 3. Featured hero = lead article của trang hiện tại (presentation
            slot — dữ liệu thật; không có "featured" flag, survey §6.4). */}
        {!loading && lead && (
          <section className="mb-14">
            <article className="group border-border/60 bg-card grid overflow-hidden rounded-2xl border transition-all duration-300 hover:border-primary/60">
              <div className="bg-muted relative h-72 overflow-hidden sm:h-96 lg:col-span-7 lg:h-auto lg:min-h-[340px]">
                {lead.thumbnail ? (
                  <img
                    src={resolveImageUrl(lead.thumbnail)}
                    alt={lead.title}
                    className="group-hover:scale-105 size-full object-cover transition-transform duration-700 ease-out"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center">
                    <Newspaper className="text-muted-foreground size-12" aria-hidden="true" focusable="false" />
                  </div>
                )}
                <div className="from-card via-card/40 to-transparent absolute inset-0 bg-gradient-to-t lg:hidden" />
                <div className="via-transparent to-card absolute inset-0 hidden bg-gradient-to-r lg:block" />
                {/* Badge "Tâm điểm tháng {M}" — tháng derives từ publishedAt
                    thật (client-derived presentation); badge thứ 2 "Dự án tiêu
                    biểu" OMIT (JSDoc đầu file). */}
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <span className="bg-primary text-primary-foreground flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold tracking-wider uppercase shadow-lg">
                    <Star className="size-3.5 fill-current" aria-hidden="true" focusable="false" />
                    Tâm điểm tháng {new Date(lead.publishedAt ?? lead.createdAt).getMonth() + 1}
                  </span>
                </div>
              </div>
              <div className="flex flex-col justify-between p-6 md:p-8 lg:col-span-5 lg:p-10">
                <div>
                  <div className="text-muted-foreground mb-4 flex flex-wrap items-center gap-4 text-xs">
                    {/* Read-time guard: content rỗng → 0 → bỏ qua chip + separator. */}
                    {estimateReadMinutes(lead.content) > 0 && (
                      <>
                        <span className="text-foreground flex items-center gap-1 font-medium">
                          <Clock className="text-primary size-4" aria-hidden="true" focusable="false" />
                          {estimateReadMinutes(lead.content)} phút đọc
                        </span>
                        <span className="bg-border size-1 rounded-full" />
                      </>
                    )}
                    <span className="flex items-center gap-1">
                      <CalendarDays className="text-primary size-4" aria-hidden="true" focusable="false" />
                      {formatDate(lead.publishedAt || lead.createdAt)}
                    </span>
                  </div>
                  <h2 className="text-2xl leading-snug font-bold transition-colors group-hover:text-primary md:text-3xl">
                    <Link to={`/tin-tuc/${lead.slug}`}>{lead.title}</Link>
                  </h2>
                  {lead.excerpt && (
                    <p className="text-muted-foreground mt-4 line-clamp-3 text-sm leading-relaxed">
                      {lead.excerpt}
                    </p>
                  )}
                  {/* Tags (#Resin16K…) OMIT — không có tags field (decision #4). */}
                </div>
                <div className="border-border/60 mt-8 flex flex-wrap items-center justify-between gap-4 border-t pt-6">
                  <div className="flex items-center gap-3">
                    <div className="border-primary/50 bg-muted text-primary flex size-10 shrink-0 items-center justify-center rounded-full border text-sm font-bold">
                      {authorInitials(lead.author)}
                    </div>
                    <div>
                      <p className="text-foreground text-xs font-semibold">{lead.author}</p>
                      {/* Role subtitle "Trưởng bộ phận Chế tác STORE 3D" OMIT —
                          không có role field (decision #4). */}
                    </div>
                  </div>
                  <Link
                    to={`/tin-tuc/${lead.slug}`}
                    className="group/cta text-primary inline-flex items-center gap-2 text-sm font-bold"
                  >
                    <span>Khám phá ngay</span>
                    <ArrowRight className="group-hover/cta:translate-x-1 size-4 transition-transform duration-200" aria-hidden="true" focusable="false" />
                  </Link>
                </div>
              </div>
            </article>
          </section>
        )}

        {/* 4. Article grid (news.html:304-546) — verbatim heading + counter
            pattern "Hiển thị X / Y bài viết" (meta.total, client-only). */}
        {loading && (
          <section className="mb-14">
            <div className="mb-8 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">Bài viết mới cập nhật</h2>
                <p className="text-muted-foreground mt-1 text-xs">
                  Góc nhìn kỹ thuật chuyên sâu và xu hướng sưu tầm mô hình đương đại
                </p>
              </div>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-muted h-80 min-h-80 animate-pulse rounded-2xl"
                />
              ))}
            </div>
          </section>
        )}

        {/* Empty state (0 published HOẶC search không có kết quả) — design
            news.html không có empty pattern riêng → giữ EmptyState hiện có. */}
        {!loading && news.length === 0 && (
          <EmptyState
            headingLevel="h2"
            title={search ? 'Không tìm thấy bài viết' : 'Chưa có bài viết'}
            description={
              search
                ? `Không có bài viết nào khớp với “${search}”. Thử từ khóa khác hoặc xem tất cả bài viết.`
                : 'Hiện tại chưa có bài viết nào. Hãy quay lại sau.'
            }
            icon={<Newspaper className="size-7" aria-hidden="true" focusable="false" />}
          />
        )}

        {!loading && grid.length > 0 && (
          <section className="mb-14">
            <div className="mb-8 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">Bài viết mới cập nhật</h2>
                <p className="text-muted-foreground mt-1 text-xs">
                  Góc nhìn kỹ thuật chuyên sâu và xu hướng sưu tầm mô hình đương đại
                </p>
              </div>
              {meta && (
                <div className="text-muted-foreground hidden text-xs sm:block">
                  {/* Counter = số bài ĐÃ render trên trang hiện tại, GỒM hero
                      lead (`news.length`) / tổng (`meta.total`) — `grid.length`
                      bỏ hero → lệch -1 ("5 / 6" trong khi 6 bài hiển thị). */}
                  <span>
                    Hiển thị {news.length} / {meta.total} bài viết
                  </span>
                </div>
              )}
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {grid.map((item) => (
                <article
                  key={item._id}
                  className="group border-border/40 bg-card flex flex-col overflow-hidden rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:border-primary/50"
                >
                  <div className="bg-muted relative h-48 w-full overflow-hidden">
                    {item.thumbnail ? (
                      <img
                        src={resolveImageUrl(item.thumbnail)}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        className="group-hover:scale-105 size-full object-cover transition-transform duration-500 ease-out"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <Newspaper className="text-muted-foreground size-12" aria-hidden="true" focusable="false" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3">
                      <span className="border-primary/40 bg-background/85 text-primary rounded-md border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur">
                        {CATEGORY_LABELS[item.category] ?? item.category}
                      </span>
                    </div>
                    {/* Read-time "N phút đọc" = client-derived (JSDoc đầu file).
                        Guard: content rỗng → 0 → không render chip. */}
                    {estimateReadMinutes(item.content) > 0 && (
                      <div className="bg-background/80 text-muted-foreground absolute right-3 bottom-3 flex items-center gap-1 rounded px-2 py-0.5 text-[11px] backdrop-blur">
                        <Clock className="text-primary size-3" aria-hidden="true" focusable="false" />
                        {estimateReadMinutes(item.content)} phút đọc
                      </div>
                    )}
                  </div>
                  <div className="flex flex-grow flex-col justify-between p-5">
                    <div>
                      <h3 className="text-base leading-snug font-bold transition-colors group-hover:text-primary line-clamp-2">
                        <Link to={`/tin-tuc/${item.slug}`}>{item.title}</Link>
                      </h3>
                      {item.excerpt && (
                        <p className="text-muted-foreground mt-2.5 line-clamp-2 text-xs leading-relaxed">
                          {item.excerpt}
                        </p>
                      )}
                    </div>
                    <div className="border-border/40 mt-6 flex items-center justify-between gap-2 border-t pt-4 text-xs">
                      <div className="text-muted-foreground flex min-w-0 items-center gap-2">
                        <User className="text-muted-foreground/70 size-4 shrink-0" aria-hidden="true" focusable="false" />
                        <span className="truncate">{item.author}</span>
                      </div>
                      <Link
                        to={`/tin-tuc/${item.slug}`}
                        className="group/cta text-primary flex shrink-0 items-center gap-1 font-semibold"
                      >
                        <span>Đọc tiếp</span>
                        <ArrowRight className="group-hover/cta:translate-x-1 size-4 transition-transform" aria-hidden="true" focusable="false" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* 5. Pagination — mechanism PRESERVED (shared Pagination + server
            meta shape: page/totalPages/hasNextPage/hasPrevPage). */}
        {meta && <Pagination meta={meta} onPageChange={(p) => updateParams({ page: String(p) })} />}

        {/* 6. CTA band (news.html:582-589) — verbatim; clause "— tư vấn miễn
            phí" OMIT per decision #5/AC6 (free-consultation claim, cùng lớp
            "Miễn phí 100%"). */}
        <section className="mb-14">
          <div className="border-border/60 bg-card relative overflow-hidden rounded-2xl border p-8 md:p-12">
            <div className="bg-primary/5 pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full blur-3xl" />
            <div className="bg-accent/5 pointer-events-none absolute -bottom-20 -left-20 h-80 w-80 rounded-full blur-3xl" />
            <div className="relative z-10 mx-auto max-w-2xl text-center">
              <div className="border-primary/40 bg-muted text-primary mx-auto mb-4 flex size-12 items-center justify-center rounded-xl border">
                <Box className="size-6" aria-hidden="true" focusable="false" />
              </div>
              <h2 className="text-2xl font-extrabold md:text-3xl">
                Sẵn sàng tạo mô hình của riêng bạn?
              </h2>
              <p className="text-muted-foreground mx-auto mt-3 max-w-xl text-sm leading-relaxed">
                Đội ngũ STORE 3D nhận in theo yêu cầu từ file 3D của bạn.
              </p>
              <div className="mt-8 flex items-center justify-center">
                <Button
                  size="lg"
                  className="rounded-xl bg-primary px-8 py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30 min-h-11"
                  asChild
                >
                  <Link to="/lien-he">
                    <MessageCircle className="size-4" aria-hidden="true" focusable="false" />
                    Liên hệ ngay
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
