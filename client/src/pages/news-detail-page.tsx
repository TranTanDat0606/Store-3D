import { useEffect, useState, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  CalendarDays,
  ChevronDown,
  Clock,
  List,
  Newspaper,
  Phone,
  Share2,
  Link2,
  ShieldCheck,
  Upload,
  Wrench,
  ArrowRight,
} from 'lucide-react'
import { toast } from 'sonner'
import { newsApi } from '@/services'
import { usePublicSettings } from '@/hooks/usePublicSettings'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { Breadcrumb } from '@/components/common/breadcrumb'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, resolveImageUrl } from '@/lib'
import { cn } from '@/lib'
import { parseMarkdownToHtml, type ParsedContent } from '@/lib/markdown'
import type { News } from '@/types'

/**
 * Trang chi tiết Tin tức — rebuild theo màn hình `.stitch/designs/news-detail.html`
 * (Plan 5 T2).
 *
 * PRESERVED (logic byte-equivalent — Review Focus #6): slug fetch
 * `newsApi.getBySlug` + error→404 path (GAP-12: draft slug = 404, giữ nguyên),
 * markdown pipeline `parseMarkdownToHtml` + `dangerouslySetInnerHTML`,
 * TOC generation từ headings (h2/h3) + IntersectionObserver scroll-spy +
 * `scrollToHeading` (HEADER_OFFSET), reading-progress scroll handler,
 * skeleton + not-found states, đích điều hướng `/tin-tuc` & `/tin-tuc/:slug`.
 * Chỉ restyle tokens-only (loại bg-grid hack — T3 sweep residual, survey §6.9).
 *
 * Omissions trung thực (decision #4/#5 — không có field server, JSDoc tại vị
 * trí render; News model = server/src/models/News.ts:8-20):
 * - Tag chips "Chủ đề:" (news-detail.html:417-425): không có tags field.
 * - Social reactions "Hữu ích (184)" + "Lưu bài" (news-detail.html:428-435):
 *   không có reactions/bookmark field; "(184)" = fabricated count (AC6).
 * - Inline product showcase card (news-detail.html:335-365): không có
 *   news→product link field.
 * - Newsletter collector box (news-detail.html:505-520): không có newsletter
 *   endpoint.
 * - View count "1.2k lượt xem" (news-detail.html:199-202): không có
 *   view-count field.
 * - Verified badge (news-detail.html:185) + role subtitle "Ban Chế tác &
 *   Đảm bảo chất lượng STORE 3D" (news-detail.html:187): không có
 *   verified/role field (cùng lớp T1 hero role omission).
 * - Support card "Chi phí tư vấn: Miễn phí 100%" row (news-detail.html:495-498):
 *   fixed service claim (decision #5, AC6) → row omitted; clause "miễn phí"
 *   also dropped from card body copy.
 * - Support card TOÀN BỘ ẩn khi cả `hotline` lẫn `supportHours` đều absent
 *   (decision #10, survey §5; live DB = `{}` → card hidden).
 *
 * Client-derived presentation (không bịa dữ liệu — tính từ data thật):
 * - Read-time "N phút đọc": KHÔNG có read-time field; tính 200 từ/phút trên
 *   content đã bỏ HTML — formula byte-identical sao chép từ T1
 *   (news-page.tsx:68-75, hàm page-local không export — tránh sửa shared file).
 * - Share "Chia sẻ Facebook" = sharer URL thật (client-side, không cần server);
 *   "Sao chép liên kết" = clipboard thật (handler design news-detail.html:208).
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

/** Read-time = client-derived presentation (200 từ/phút trên content đã bỏ HTML). */
function estimateReadMinutes(content?: string): number {
  const text = (content ?? '').replace(/<[^>]*>/g, ' ')
  const words = text.split(/\s+/).filter(Boolean).length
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

const HEADER_OFFSET = 100

interface HeadingItem {
  level: number
  text: string
  id: string
}

function scrollToHeading(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const y = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET
  window.scrollTo({ top: y, behavior: 'smooth' })
}

/* ───────── Reading progress (logic PRESERVED, restyle track/fill tokens) ───────── */
function ReadingProgress() {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    const handler = () => {
      const st = document.documentElement.scrollTop
      const sh = document.documentElement.scrollHeight - document.documentElement.clientHeight
      setProgress(sh > 0 ? (st / sh) * 100 : 0)
    }
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-50 h-1 w-full overflow-hidden bg-border"
    >
      <div
        className="h-full bg-primary transition-[width] duration-150 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  )
}

/* ───────── Desktop TOC (generation/scroll-spy logic PRESERVED, restyled per screen) ───────── */
function TocDesktop({ headings }: { headings: HeadingItem[] }) {
  const [activeId, setActiveId] = useState('')

  useEffect(() => {
    if (!headings.length) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setActiveId(e.target.id)
            return
          }
        }
      },
      { rootMargin: `-${HEADER_OFFSET}px 0px -65% 0px`, threshold: 0 }
    )
    headings.forEach((h) => {
      const el = document.getElementById(h.id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [headings])

  if (!headings.length) return null

  return (
    <nav aria-label="Mục lục bài viết" className="border-border/60 bg-card rounded-2xl border p-6 shadow-sm">
      <div className="border-border/60 mb-4 flex items-center gap-2 border-b pb-3">
        <List className="text-primary size-4" aria-hidden="true" focusable="false" />
        <h3 className="text-foreground text-xs font-bold tracking-[0.14em] uppercase">
          Mục lục bài viết
        </h3>
      </div>
      <ul className="space-y-1.5">
        {headings.map((h, i) => {
          const active = activeId === h.id
          return (
            <li key={i}>
              <button
                onClick={() => scrollToHeading(h.id)}
                className={cn(
                  'flex w-full items-start gap-2.5 rounded-lg border-l-2 py-1.5 pr-3 pl-3 text-left text-[13px] leading-snug transition-all duration-150',
                  h.level === 3 && 'ml-4',
                  active
                    ? 'border-primary bg-muted font-bold text-primary'
                    : 'border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                )}
              >
                <span className={cn('font-mono text-xs', active ? 'text-primary' : 'text-muted-foreground/60')}>
                  {i + 1}.
                </span>
                <span className="min-w-0 break-words">{h.text}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/* ───────── Mobile TOC (logic PRESERVED, restyled) ───────── */
function TocMobile({ headings }: { headings: HeadingItem[] }) {
  const [open, setOpen] = useState(false)
  const [activeId, setActiveId] = useState('')

  useEffect(() => {
    if (!headings.length) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setActiveId(e.target.id)
            return
          }
        }
      },
      { rootMargin: `-${HEADER_OFFSET}px 0px -65% 0px`, threshold: 0 }
    )
    headings.forEach((h) => {
      const el = document.getElementById(h.id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [headings])

  if (!headings.length) return null

  return (
    <div className="mb-6 lg:hidden">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="toc-mobile-panel"
        className="border-border/60 bg-card flex w-full items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium shadow-sm"
      >
        <span className="flex items-center gap-2">
          <List className="text-primary size-4" aria-hidden="true" focusable="false" />
          Mục lục bài viết
        </span>
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" focusable="false" />
      </button>
      {open && (
        <div id="toc-mobile-panel" className="border-border/60 bg-card mt-2 rounded-xl border p-3 shadow-sm">
          <ul className="space-y-0.5">
            {headings.map((h, i) => {
              const active = activeId === h.id
              return (
                <li key={i}>
                  <button
                    onClick={() => {
                      // Close FIRST, then measure on the next frame so the target
                      // y is computed against the collapsed layout (panel removed
                      // above the content) — otherwise the heading lands ~panelHeight
                      // too high (Plan 5 T6b defect).
                      setOpen(false)
                      requestAnimationFrame(() => scrollToHeading(h.id))
                    }}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors',
                      h.level === 3 && 'ml-4',
                      active
                        ? 'bg-muted font-semibold text-primary'
                        : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                    )}
                  >
                    <span
                      className={cn(
                        'size-1.5 shrink-0 rounded-full',
                        active ? 'bg-primary' : 'bg-border'
                      )}
                    />
                    {h.text}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

/* ───────── Main Page ───────── */
export default function NewsDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const [news, setNews] = useState<News | null>(null)
  const [related, setRelated] = useState<News[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const { settings } = usePublicSettings()

  // Dynamic title — cùng convention T3 plan-4 (product-detail: `product?.name ?? 'Sản phẩm'`);
  // useDocumentTitle tự nối suffix " | Store 3D".
  useDocumentTitle(news?.title ?? 'Bài viết')

  useEffect(() => {
    if (!slug) {
      setNotFound(true)
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    newsApi
      .getBySlug(slug)
      .then(async (n) => {
        if (cancelled) return
        setNews(n)
        window.scrollTo(0, 0)
        try {
          // Related (decision #7): server list KHÔNG có param `exclude`
          // (newsQuerySchema server/src/validators/news.ts:15-21) → fetch
          // limit 4 rồi filter client-side loại slug hiện tại (presentation
          // của data thật, planner-sanctioned). Section tự ẩn khi 0 còn lại
          // (tổng ≤ 1 bài → sau filter = 0).
          const res = await newsApi.list({ limit: 4 })
          if (!cancelled) {
            setRelated(res.data.filter((item) => item.slug !== n.slug).slice(0, 3))
          }
        } catch { /* ignore */ }
      })
      .catch(() => { if (!cancelled) setNotFound(true) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [slug])

  const parsed: ParsedContent | null = useMemo(() => {
    if (!news?.content) return null
    return parseMarkdownToHtml(news.content)
  }, [news?.content])

  const headings = parsed?.headings ?? []

  /* Loading */
  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="mb-4 h-5 w-64" />
        <Skeleton className="mb-3 h-6 w-32" />
        <Skeleton className="mb-6 h-12 w-3/4" />
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Skeleton className="mb-8 h-64 w-full rounded-2xl sm:h-80" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="mt-3 h-4 w-5/6" />
            <Skeleton className="mt-3 h-4 w-4/6" />
          </div>
          <div className="hidden lg:col-span-4 lg:block">
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        </div>
      </div>
    )
  }

  /* Not found (GAP-12: draft slug cũng vào đây — server published-only) */
  if (notFound || !news) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-bold">Không tìm thấy bài viết</h1>
        <p className="text-muted-foreground mt-2">Bài viết có thể đã bị xóa hoặc không tồn tại.</p>
        <Button className="mt-6" asChild>
          <Link to="/tin-tuc">Quay lại tin tức</Link>
        </Button>
      </div>
    )
  }

  const categoryLabel = CATEGORY_LABELS[news.category] ?? news.category
  const published = news.publishedAt || news.createdAt

  // Support card (decision #10, survey §5): hide-on-absent — ẩn toàn card khi
  // cả hotline lẫn supportHours đều vắng (live DB settings = `{}` → ẩn).
  const hotline = settings.hotline?.trim()
  const supportHours = settings.supportHours?.trim()

  const shareUrl =
    typeof window !== 'undefined'
      ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`
      : '#'

  return (
    <div className="relative min-h-screen">
      <ReadingProgress />

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Breadcrumb — theo screen: Trang chủ / Tin tức & Cẩm nang / {category} / {title} */}
        {/* flex-wrap: chuỗi 4 crumb dài (title) tràn ~2px @375 nếu bắt flex
            nowrap — fix qua className prop, KHÔNG sửa shared Breadcrumb. */}
        <Breadcrumb
          className="mb-8 flex-wrap"
          items={[
            { label: 'Tin tức & Cẩm nang', href: '/tin-tuc' },
            { label: categoryLabel, href: `/tin-tuc?category=${news.category}` },
            { label: news.title },
          ]}
        />

        {/* Article header (news-detail.html:166-215) — category chip + H1 + meta row */}
        <header className="mb-8 max-w-4xl">
          <div className="border-primary/30 bg-muted text-primary mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold tracking-wider uppercase">
            <span className="bg-primary size-1.5 animate-pulse rounded-full" />
            {categoryLabel}
          </div>
          <h1 className="text-3xl leading-[1.2] font-extrabold tracking-tight break-words sm:text-4xl md:text-5xl">
            {news.title}
          </h1>
          <div className="border-border/60 mt-6 flex flex-wrap items-center justify-between gap-4 border-y py-4 text-sm">
            <div className="flex min-w-0 items-center gap-3">
              <div className="border-primary/50 bg-muted text-primary flex size-11 shrink-0 items-center justify-center rounded-full border text-sm font-bold">
                {authorInitials(news.author)}
              </div>
              <div className="min-w-0">
                <p className="text-foreground truncate text-sm font-bold">{news.author}</p>
                {/* Role subtitle "Ban Chế tác & Đảm bảo chất lượng STORE 3D" + verified
                    badge OMIT — không có role/verified field (JSDoc đầu file). */}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <div className="text-muted-foreground flex items-center gap-1.5 text-xs sm:text-sm">
                <CalendarDays className="size-4" aria-hidden="true" focusable="false" />
                <span>{formatDate(published)}</span>
              </div>
              {/* Read-time = client-derived (200 từ/phút, JSDoc đầu file) — thay cho
                  "5 phút đọc" bị BỎ ở T3 (nay computable từ content thật, cùng formula T1). */}
              <div className="text-muted-foreground flex items-center gap-1.5 text-xs sm:text-sm">
                <Clock className="size-4" aria-hidden="true" focusable="false" />
                <span>{estimateReadMinutes(news.content)} phút đọc</span>
              </div>
              {/* View count "1.2k lượt xem" OMIT — không có view-count field. */}
              <div className="border-border/60 flex items-center gap-2 border-l pl-4">
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Chia sẻ Facebook"
                  aria-label="Chia sẻ Facebook"
                  className="bg-muted hover:bg-muted/70 text-muted-foreground hover:text-primary flex size-11 items-center justify-center rounded-lg transition-all active:scale-95"
                >
                  <Share2 className="size-4" aria-hidden="true" focusable="false" />
                </a>
                <button
                  title="Sao chép liên kết"
                  aria-label="Sao chép liên kết"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href)
                    toast.success('Đã sao chép liên kết bài viết!')
                  }}
                  className="bg-muted hover:bg-muted/70 text-muted-foreground hover:text-primary flex size-11 items-center justify-center rounded-lg transition-all active:scale-95"
                >
                  <Link2 className="size-4" aria-hidden="true" focusable="false" />
                </button>
                {/* "Lưu bài" (bookmark) button OMIT — không có bookmark persistence
                    endpoint cho bài viết (JSDoc đầu file). */}
              </div>
            </div>
          </div>
        </header>

        {/* ═══════ 2-COLUMN LAYOUT (grid per screen) ═══════ */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* ─── MAIN ARTICLE COLUMN (8 cols) ─── */}
          {/* AC9: `<section>`, không phải `<main>` — shell (layouts/main-layout.tsx)
              sở hữu `<main>` duy nhất của page (Plan 4 AC9 fix giữ nguyên). */}
          <section className="min-w-0 lg:col-span-8">
            <TocMobile headings={headings} />

            {/* Thumbnail — real field qua C7 resolveImageUrl */}
            {news.thumbnail && (
              <div className="border-border/60 mb-8 overflow-hidden rounded-2xl border">
                <img
                  src={resolveImageUrl(news.thumbnail)}
                  alt={news.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full object-cover max-h-[480px]"
                />
              </div>
            )}

            {/* Lead = excerpt (real field — presentation slot cho design lead block) */}
            {news.excerpt && (
              <div className="border-primary/60 bg-muted/50 mb-8 rounded-r-xl rounded-l border-l-4 border-y border-r py-5 pr-6 pl-5">
                <p className="text-foreground text-base leading-relaxed font-medium italic md:text-lg">
                  {news.excerpt}
                </p>
              </div>
            )}

            {/* Article Body — markdown pipeline PRESERVED (parseMarkdownToHtml +
                dangerouslySetInnerHTML), prose styling refresh tokens-only */}
            {parsed && (
              <div
                className={cn(
                  'news-article prose prose-invert mx-auto max-w-[820px] break-words',
                  'prose-headings:scroll-mt-[100px]',
                  'prose-h2:text-2xl prose-h2:font-bold prose-h2:text-foreground prose-h2:font-[inherit]',
                  'prose-h2:mt-12 prose-h2:mb-4',
                  'prose-h3:text-lg prose-h3:font-semibold prose-h3:text-foreground',
                  'prose-h3:mt-8 prose-h3:mb-3',
                  'prose-p:text-base prose-p:leading-[1.8] prose-p:text-muted-foreground',
                  'prose-p:mb-5',
                  'prose-a:font-medium prose-a:no-underline hover:prose-a:underline prose-a:text-accent',
                  'prose-strong:text-foreground prose-strong:font-semibold',
                  'prose-li:text-muted-foreground prose-li:my-1.5 prose-li:marker:text-primary',
                  'prose-ul:my-4 prose-ol:my-4',
                  'prose-blockquote:border-l-primary prose-blockquote:bg-muted/50',
                  'prose-blockquote:rounded-r-xl prose-blockquote:py-4 prose-blockquote:pr-6 prose-blockquote:pl-5 prose-blockquote:my-8',
                  'prose-blockquote:text-foreground prose-blockquote:font-medium prose-blockquote:not-italic',
                  'prose-img:rounded-xl prose-img:border prose-img:border-border/60 prose-img:shadow-md',
                  'prose-code:break-all prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:rounded',
                  'prose-pre:overflow-x-auto'
                )}
                dangerouslySetInnerHTML={{ __html: parsed.html }}
              />
            )}

            {/* Tag chips "Chủ đề:" / reactions "Hữu ích (184)" / "Lưu bài" OMIT
                (news-detail.html:417-437) — không có tags/reactions/bookmark field
                (decision #4, AC6; xem JSDoc đầu file). */}
          </section>

          {/* ─── RIGHT STICKY SIDEBAR (4 cols) ─── */}
          <aside className="lg:col-span-4">
            <div className="space-y-6 lg:sticky lg:top-24">
              <TocDesktop headings={headings} />

              {/* Support card (news-detail.html:472-504) — settings hide-on-absent
                  (decision #10, survey §5). Row "Chi phí tư vấn: Miễn phí 100%" OMIT
                  (fixed claim, AC6); card ẩn hẳn khi hotline+supportHours cùng absent. */}
              {(hotline || supportHours) && (
                <div className="border-border/60 bg-muted/40 relative overflow-hidden space-y-4 rounded-2xl border p-6">
                  <div className="flex items-center gap-3">
                    <div className="bg-card border-primary/40 flex size-10 shrink-0 items-center justify-center rounded-xl border">
                      <Wrench className="text-primary size-5" aria-hidden="true" focusable="false" />
                    </div>
                    <div>
                      <h4 className="text-foreground text-sm font-bold">Tư vấn bảo dưỡng mô hình</h4>
                      <p className="text-muted-foreground text-xs">Xưởng Chế tác &amp; Phục hồi STORE 3D</p>
                    </div>
                  </div>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    Mô hình của bạn bị gãy chi tiết mảnh, trầy xước sơn hoặc lỏng khớp nối? Gửi ảnh
                    tình trạng để kỹ thuật viên xưởng hỗ trợ phục chế.
                  </p>
                  <div className="border-border/60 space-y-2 border-t pt-2">
                    {hotline && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Hotline kỹ thuật:</span>
                        <a
                          href={`tel:${hotline.replace(/\s/g, '')}`}
                          className="text-primary font-bold hover:underline"
                        >
                          {hotline}
                        </a>
                      </div>
                    )}
                    {supportHours && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Thời gian hỗ trợ:</span>
                        <span className="text-foreground font-medium">{supportHours}</span>
                      </div>
                    )}
                  </div>
                  {hotline && (
                    <a
                      href={`tel:${hotline.replace(/\s/g, '')}`}
                      className="border-primary/40 text-primary hover:bg-muted flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition-all active:scale-95"
                    >
                      <Phone className="size-4" aria-hidden="true" focusable="false" />
                      Gọi ngay {hotline}
                    </a>
                  )}
                </div>
              )}

              {/* Newsletter collector box (news-detail.html:505-520) OMIT — không có
                  newsletter endpoint (decision #4; xem JSDoc đầu file). */}

              {/* Inline product showcase card (news-detail.html:335-365) OMIT — không
                  có news→product link field (decision #4; xem JSDoc đầu file). */}
            </div>
          </aside>
        </div>

        {/* ═══════ Related Articles (news-detail.html:528-619) ═══════ */}
        {related.length > 0 && (
          <section className="border-border/60 mt-14 border-t py-12">
            <div className="mb-8 flex items-center justify-between gap-4">
              <div>
                <span className="text-primary mb-1 block text-xs font-bold tracking-widest uppercase">
                  Kiến thức chuyên sâu
                </span>
                <h2 className="text-2xl font-extrabold md:text-3xl">Bài viết liên quan</h2>
              </div>
              <Link
                to="/tin-tuc"
                className="text-primary hover:text-primary/80 hidden items-center gap-1 text-sm font-semibold sm:inline-flex"
              >
                Xem tất cả cẩm nang
                <ArrowRight className="size-4" aria-hidden="true" focusable="false" />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {related.map((item) => (
                <article
                  key={item._id}
                  className="border-border/60 bg-card group flex flex-col overflow-hidden rounded-2xl border transition-all duration-300 hover:border-primary/60"
                >
                  <div className="bg-muted relative aspect-[16/10] overflow-hidden">
                    {item.thumbnail ? (
                      <img
                        src={resolveImageUrl(item.thumbnail)}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        className="group-hover:scale-105 size-full object-cover transition-transform duration-500"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <Newspaper className="text-muted-foreground size-8" aria-hidden="true" focusable="false" />
                      </div>
                    )}
                    <span className="border-border/60 bg-background/85 text-primary absolute top-3 left-3 rounded-md border px-2.5 py-0.5 text-[11px] font-bold uppercase backdrop-blur">
                      {CATEGORY_LABELS[item.category] ?? item.category}
                    </span>
                  </div>
                  <div className="flex flex-grow flex-col justify-between p-5">
                    <div>
                      <div className="text-muted-foreground mb-2 flex items-center gap-3 text-xs">
                        <span>{formatDate(item.publishedAt || item.createdAt)}</span>
                        <span>•</span>
                        <span>{estimateReadMinutes(item.content)} phút đọc</span>
                      </div>
                      <h3 className="text-foreground group-hover:text-primary text-base leading-snug font-bold transition-colors line-clamp-2">
                        <Link to={`/tin-tuc/${item.slug}`}>{item.title}</Link>
                      </h3>
                      {item.excerpt && (
                        <p className="text-muted-foreground mt-2 line-clamp-2 text-xs leading-relaxed">
                          {item.excerpt}
                        </p>
                      )}
                    </div>
                    <Link
                      to={`/tin-tuc/${item.slug}`}
                      className="text-primary inline-flex items-center gap-1.5 pt-4 text-xs font-bold hover:underline"
                    >
                      Đọc tiếp
                      <ArrowRight className="size-3.5" aria-hidden="true" focusable="false" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* ═══════ CTA band (news-detail.html:623-663) — copy verbatim; hotline +
            hours trust items = settings hide-on-absent (contract §5, cùng CtaBand
            precedent components/home/cta-band.tsx). "Gửi file in theo yêu cầu" →
            /lien-he (chưa có luồng upload — deviation đã adjudicated ở Plan 3). */}
        <section className="pb-20">
          <div className="border-primary/20 bg-card relative overflow-hidden rounded-3xl border p-8 md:p-12">
            <div className="bg-primary/10 pointer-events-none absolute -right-20 -bottom-20 h-96 w-96 rounded-full blur-3xl" />
            <div className="relative z-10 max-w-3xl space-y-4">
              <div className="border-border/60 bg-muted text-primary inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold">
                <Wrench className="size-4" aria-hidden="true" focusable="false" />
                Dịch vụ chế tác theo yêu cầu
              </div>
              <h2 className="text-2xl leading-tight font-extrabold md:text-4xl">
                Tạo mô hình in 3D của riêng bạn — Liên hệ STORE 3D
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
                Bạn có file 3D độc quyền hoặc cần phục chế mô hình? Đội ngũ kỹ thuật viên xưởng STORE
                3D nhận in theo yêu cầu với vật liệu cao cấp Resin 8K Ultra &amp; FDM Carbon.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-4">
                <Button
                  size="lg"
                  className="rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30 min-h-11"
                  asChild
                >
                  <Link to="/lien-he">
                    <Upload className="size-4" aria-hidden="true" focusable="false" />
                    Gửi file in theo yêu cầu
                  </Link>
                </Button>
                {hotline && (
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-foreground/15 bg-background/60 rounded-xl px-6 text-sm font-bold hover:border-primary/50 hover:text-primary min-h-11"
                    asChild
                  >
                    <a href={`tel:${hotline.replace(/\s/g, '')}`}>
                      <Phone className="size-4 text-primary" aria-hidden="true" focusable="false" />
                      Tư vấn qua Hotline: {hotline}
                    </a>
                  </Button>
                )}
              </div>
              <div className="text-muted-foreground flex flex-wrap items-center gap-6 pt-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="text-primary size-4" aria-hidden="true" focusable="false" />
                  Bảo mật file thiết kế
                </span>
                {supportHours && (
                  <span className="flex items-center gap-1.5">
                    <Clock className="text-primary size-4" aria-hidden="true" focusable="false" />
                    Hỗ trợ khách hàng: {supportHours}
                  </span>
                )}
                {hotline && (
                  <span className="flex items-center gap-1.5">
                    <Phone className="text-primary size-4" aria-hidden="true" focusable="false" />
                    Hotline: {hotline}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
