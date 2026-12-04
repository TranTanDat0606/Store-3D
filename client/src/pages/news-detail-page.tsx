import { useEffect, useState, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronDown,
  Link2,
  List,
  Newspaper,
  Share2,
  Wrench,
} from 'lucide-react'
import { toast } from 'sonner'
import { newsApi } from '@/services'
import { usePublicSettings } from '@/hooks/usePublicSettings'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, resolveImageUrl } from '@/lib'
import { cn } from '@/lib'
import { parseMarkdownToHtml, type ParsedContent } from '@/lib/markdown'
import type { News } from '@/types'

/**
 * Trang chi tiết Tin tức — rebuild theo frame Figma `47:30608` (news-detail.png):
 * breadcrumb, category eyebrow, tiêu đề + excerpt + meta, ảnh hero full-width,
 * TOC dính cột trái ("Trong bài viết") + body markdown, dòng "Chủ đề" +
 * "Tất cả bài viết", và tối đa 3 bài liên quan dạng compact 3-up.
 *
 * PRESERVED (logic byte-equivalent — Review Focus #6): slug fetch
 * `newsApi.getBySlug` + error→404 path (GAP-12: draft slug = 404, giữ nguyên),
 * markdown pipeline `parseMarkdownToHtml` + `dangerouslySetInnerHTML`,
 * TOC generation từ headings (h2/h3) + IntersectionObserver scroll-spy +
 * `scrollToHeading` (HEADER_OFFSET), reading-progress scroll handler,
 * skeleton + not-found states, share Facebook + copy-link thật,
 * đích điều hướng `/tin-tuc` & `/tin-tuc/:slug`.
 *
 * Omissions trung thực (decision #4/#5 — không có field server, JSDoc tại vị
 * trí render; News model = server/src/models/News.ts:8-20):
 * - Tag chips "Chủ đề:" nhiều tag (news-detail.html:417-425): không có tags
 *   field → chỉ render category thật.
 * - Social reactions "Hữu ích (184)" + "Lưu bài" (news-detail.html:428-435):
 *   không có reactions/bookmark field; "(184)" = fabricated count (AC6).
 * - Inline product showcase card (news-detail.html:335-365): không có
 *   news→product link field.
 * - Newsletter collector box (news-detail.html:505-520): không có newsletter
 *   endpoint.
 * - View count "1.2k lượt xem" (news-detail.html:199-202): không có
 *   view-count field.
 * - Verified badge + role subtitle: không có verified/role field.
 * - CTA band "Tạo mô hình in 3D của riêng bạn" (news-detail.html:623-663):
 *   Figma frame kết thúc ở bài liên quan → bỏ band marketing (không mất dữ
 *   liệu; link /lien-he vẫn có ở header/footer).
 * - Support card chỉ render khi `hotline`/`supportHours` có giá trị
 *   (decision #10; live DB = `{}` → ẩn).
 *
 * Client-derived presentation (không bịa dữ liệu — tính từ data thật):
 * - Read-time "N phút đọc": KHÔNG có read-time field; tính 200 từ/phút trên
 *   content đã bỏ HTML.
 * - Share "Chia sẻ Facebook" = sharer URL thật (client-side, không cần server);
 *   "Sao chép liên kết" = clipboard thật.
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
    <nav aria-label="Mục lục bài viết" className="hidden lg:block">
      <h3 className="text-[13px] leading-5 font-bold text-[#111827]">Trong bài viết</h3>
      <ul className="mt-3 space-y-2.5">
        {headings.map((h, i) => {
          const active = activeId === h.id
          return (
            <li key={i}>
              <button
                onClick={() => scrollToHeading(h.id)}
                className={cn(
                  'block w-full text-left text-[13px] leading-5 transition-colors',
                  h.level === 3 && 'pl-3',
                  active
                    ? 'text-primary font-medium'
                    : 'text-[#6B7280] hover:text-[#111827]'
                )}
              >
                {h.text}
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
          // của data thật, planner-sanctioned). Render tối đa 3 bài (compact
          // 3-up); section tự ẩn khi 0 còn lại.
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
    <div className="relative">
      <ReadingProgress />

      <div className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        {/* Breadcrumb (Figma news-detail frame) */}
        <nav
          aria-label="Đường dẫn trang"
          className="flex flex-wrap items-center gap-2 text-[13px] leading-5"
        >
          <Link to="/" className="text-[#6B7280] transition-colors hover:text-primary">
            Trang chủ
          </Link>
          <span className="text-[#D1D5DB]">/</span>
          <Link to="/tin-tuc" className="text-[#6B7280] transition-colors hover:text-primary">
            Tin tức
          </Link>
          {categoryLabel !== 'Tin tức' && (
            <>
              <span className="text-[#D1D5DB]">/</span>
              <span className="text-[#111827]">{categoryLabel}</span>
            </>
          )}
        </nav>

        {/* Article header */}
        <header className="mt-4">
          <p className="text-primary text-[11px] leading-4 font-bold tracking-[0.12em] uppercase">
            {categoryLabel}
          </p>
          <h1 className="mt-3 max-w-4xl text-[28px] leading-9 font-bold break-words text-[#111827] sm:text-[36px] sm:leading-[46px]">
            {news.title}
          </h1>
          {news.excerpt && (
            <p className="mt-3 max-w-4xl text-[15px] leading-6 text-[#6B7280]">{news.excerpt}</p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-[12px] leading-5 text-[#6B7280]">
              <span>{formatDate(published)}</span>
              <span aria-hidden="true">·</span>
              <span>{estimateReadMinutes(news.content)} phút đọc</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#111827]">{news.author}</span>
            </div>
            {/* Share actions preserved (real Facebook sharer URL + clipboard). */}
            <div className="flex items-center gap-2">
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Chia sẻ Facebook"
                aria-label="Chia sẻ Facebook"
                className="flex size-9 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#6B7280] transition-colors hover:border-primary hover:text-primary"
              >
                <Share2 className="size-4" aria-hidden="true" focusable="false" />
              </a>
              <button
                type="button"
                title="Sao chép liên kết"
                aria-label="Sao chép liên kết"
                onClick={() => {
                  navigator.clipboard?.writeText(window.location.href)
                  toast.success('Đã sao chép liên kết bài viết!')
                }}
                className="flex size-9 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#6B7280] transition-colors hover:border-primary hover:text-primary"
              >
                <Link2 className="size-4" aria-hidden="true" focusable="false" />
              </button>
            </div>
          </div>
        </header>

        {/* Hero image — full content width (Figma) */}
        {news.thumbnail && (
          <div className="mt-6 overflow-hidden rounded-xl bg-[#F9FAFB]">
            <img
              src={resolveImageUrl(news.thumbnail)}
              alt={news.title}
              decoding="async"
              className="max-h-[520px] w-full object-cover"
            />
          </div>
        )}

        {/* Two-column: sticky TOC (left) + article body (right) */}
        <div className="mt-8 flex flex-col gap-8 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12">
          <aside className="order-2 lg:sticky lg:top-24 lg:order-none lg:self-start">
            <TocDesktop headings={headings} />

            {/* Support card — settings hide-on-absent (live DB `{}` → hidden).
                Figma has no equivalent block; kept because hotline/hours are
                real owner-provided data when configured. */}
            {(hotline || supportHours) && (
              <div className="mt-8 rounded-xl border border-[#E5E7EB] bg-white p-4">
                <div className="flex items-center gap-2.5">
                  <span className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg">
                    <Wrench className="size-4" aria-hidden="true" focusable="false" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-[13px] leading-5 font-semibold text-[#111827]">
                      Tư vấn bảo dưỡng mô hình
                    </h4>
                    <p className="text-[11px] leading-4 text-[#9CA3AF]">Xưởng Chế tác 3D RUBY</p>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5 border-t border-[#F3F4F6] pt-3 text-[12px] leading-5">
                  {hotline && (
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-[#6B7280]">Hotline</span>
                      <a
                        href={`tel:${hotline.replace(/\s/g, '')}`}
                        className="text-primary font-semibold hover:underline"
                      >
                        {hotline}
                      </a>
                    </p>
                  )}
                  {supportHours && (
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-[#6B7280]">Hỗ trợ</span>
                      <span className="font-medium text-[#111827]">{supportHours}</span>
                    </p>
                  )}
                </div>
              </div>
            )}
          </aside>

          <section className="order-1 min-w-0 lg:order-none">
            <TocMobile headings={headings} />

            {parsed && (
              <div
                className={cn(
                  'news-article prose max-w-none break-words',
                  'prose-h2:scroll-mt-[100px] prose-h3:scroll-mt-[100px]',
                  'prose-h2:text-[20px] prose-h2:leading-7 prose-h2:font-bold prose-h2:text-[#111827]',
                  'prose-h2:mt-8 prose-h2:mb-3 prose-h2:first:mt-0',
                  'prose-h3:text-[16px] prose-h3:leading-6 prose-h3:font-semibold prose-h3:text-[#111827]',
                  'prose-h3:mt-6 prose-h3:mb-2',
                  'prose-p:text-[15px] prose-p:leading-7 prose-p:text-[#4B5563] prose-p:mb-4',
                  'prose-a:font-medium prose-a:text-primary prose-a:no-underline hover:prose-a:underline',
                  'prose-strong:font-semibold prose-strong:text-[#111827]',
                  'prose-li:text-[#4B5563] prose-li:my-1 prose-li:marker:text-primary',
                  'prose-ul:my-4 prose-ol:my-4',
                  'prose-blockquote:border-l-primary prose-blockquote:bg-[#FAFAFA] prose-blockquote:my-6',
                  'prose-blockquote:rounded-r-lg prose-blockquote:py-3 prose-blockquote:pr-5 prose-blockquote:pl-4',
                  'prose-blockquote:text-[#4B5563] prose-blockquote:not-italic',
                  'prose-img:rounded-lg prose-img:border prose-img:border-[#E5E7EB]',
                  'prose-code:break-all prose-code:rounded prose-code:bg-[#F3F4F6] prose-code:px-1 prose-code:py-0.5',
                  'prose-pre:overflow-x-auto'
                )}
                dangerouslySetInnerHTML={{ __html: parsed.html }}
              />
            )}
          </section>
        </div>

        {/* Topic + back link (Figma footer row) */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-5">
          <p className="text-[12px] leading-5 text-[#6B7280]">
            Chủ đề: <span className="font-medium text-[#111827]">{categoryLabel}</span>
          </p>
          <Link
            to="/tin-tuc"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E5E7EB] px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Tất cả bài viết
          </Link>
        </div>

        {/* Related articles — compact 3-up (max 3, smaller cards) */}
        {related.length > 0 && (
          <section className="mt-8" aria-labelledby="related-articles-heading">
            <h2
              id="related-articles-heading"
              className="text-[18px] leading-6 font-bold text-[#111827] sm:text-[20px] sm:leading-7"
            >
              Đọc thêm từ vũ trụ mô hình
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {related.map((item) => (
                <article
                  key={item._id}
                  className="group relative flex flex-row overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-shadow duration-300 hover:shadow-[0_8px_24px_rgba(17,24,39,0.08)] sm:flex-col"
                >
                  <Link
                    to={`/tin-tuc/${item.slug}`}
                    className="relative block aspect-[4/3] w-24 shrink-0 overflow-hidden bg-[#F6F7F8] sm:aspect-[16/9] sm:w-full"
                    aria-label={item.title}
                    tabIndex={-1}
                  >
                    {item.thumbnail ? (
                      <img
                        src={resolveImageUrl(item.thumbnail)}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                    ) : (
                      <span className="flex size-full items-center justify-center text-gray-300">
                        <Newspaper className="size-6 sm:size-7" aria-hidden="true" focusable="false" />
                      </span>
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="line-clamp-1 text-[10px] font-semibold tracking-[0.12em] text-[#6B7280] uppercase">
                        {CATEGORY_LABELS[item.category] ?? item.category}
                      </span>
                      <span className="hidden shrink-0 text-[10px] leading-4 text-[#9CA3AF] sm:inline">
                        {estimateReadMinutes(item.content)} phút đọc
                      </span>
                    </div>
                    <h3 className="mt-1 line-clamp-2 text-[13px] leading-5 font-bold text-[#111827] sm:mt-1.5 sm:text-[14px]">
                      <Link
                        to={`/tin-tuc/${item.slug}`}
                        className="transition-colors after:absolute after:inset-0 after:z-10 after:content-[''] hover:text-primary sm:after:hidden"
                      >
                        {item.title}
                      </Link>
                    </h3>
                    {item.excerpt && (
                      <p className="mt-1 hidden line-clamp-2 text-[12px] leading-5 text-[#6B7280] sm:mt-1.5 sm:block">
                        {item.excerpt}
                      </p>
                    )}
                    <div className="mt-auto flex items-center justify-between gap-2 pt-2 sm:pt-3">
                      <span className="text-[10px] leading-4 text-[#9CA3AF]">
                        {formatDate(item.publishedAt || item.createdAt)}
                      </span>
                      {/* Mobile: whole card is the tap target (title link ::after overlay). */}
                      <span
                        aria-hidden="true"
                        className="inline-flex h-7 items-center rounded-lg border border-[#E5E7EB] px-2.5 text-[10px] font-semibold text-[#111827] sm:hidden"
                      >
                        Đọc tiếp
                      </span>
                      <Link
                        to={`/tin-tuc/${item.slug}`}
                        className="hidden h-8 items-center rounded-lg border border-[#E5E7EB] px-3 text-[11px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary sm:inline-flex"
                      >
                        Đọc tiếp
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
