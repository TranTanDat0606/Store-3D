import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Newspaper, Search } from 'lucide-react'
import { newsApi } from '@/services'
import { Pagination } from '@/components/common/pagination'
import { EmptyState } from '@/components/common/empty-state'
import { Input } from '@/components/ui/input'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn, formatDate, resolveImageUrl } from '@/lib'
import type { News, PaginationMeta } from '@/types'

/**
 * News list page rebuilt to the Figma frame `47:30504 — 3D RUBY — Tin tức`.
 *
 * PRESERVED (logic unchanged): `newsApi.list({page, limit:9, category, search})`
 * + `newsApi.categories()` chips, URL params `page`/`category`/`search`,
 * pagination meta, skeleton, EmptyState, and navigation to `/tin-tuc/:slug`.
 *
 * Read-time chips are client-derived (200 words/minute from the real `content`)
 * exactly as before. Category counts on the tabs stay omitted because the API
 * exposes no per-category count; only the "Tất cả" tab shows the real total.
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

function estimateReadMinutes(content?: string): number {
  const text = (content ?? '').replace(/<[^>]*>/g, ' ')
  const words = text.split(/\s+/).filter(Boolean).length
  if (words === 0) return 0
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE))
}

function categoryLabel(category?: string): string {
  if (!category) return 'Tin tức'
  return CATEGORY_LABELS[category] ?? category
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

  useEffect(() => {
    newsApi.categories().then(setCategories).catch(() => {})
  }, [])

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
    if (!('page' in updates)) params.set('page', '1')
    setSearchParams(params)
  }

  useEffect(() => {
    setSearchInput(search)
  }, [search])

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
    <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <nav aria-label="Breadcrumb" className="text-[13px] leading-5 text-[#6B7280]">
        <Link to="/" className="transition-colors hover:text-primary">
          Trang chủ
        </Link>
        <span className="mx-2 text-[#D1D5DB]" aria-hidden="true">
          /
        </span>
        <span aria-current="page" className="text-[#111827]">
          Tin tức
        </span>
      </nav>

      {/* Page header */}
      <div className="mt-3">
        <h1 className="text-[28px] leading-9 font-bold text-[#111827] sm:text-[34px] sm:leading-[42px]">
          Tin tức &amp; cập nhật
        </h1>
        <p className="mt-2 text-[14px] leading-6 text-[#6B7280]">
          Những câu chuyện mới nhất từ vũ trụ mô hình.
        </p>
      </div>

      {/* Category tabs */}
      <div
        role="group"
        aria-label="Danh mục tin tức"
        className="mt-6 flex flex-wrap items-center gap-x-7 border-b border-[#E5E7EB]"
      >
        <button
          type="button"
          onClick={() => updateParams({ category: null })}
          aria-pressed={!category}
          className={cn(
            '-mb-px shrink-0 border-b-2 pb-3 text-[13px] leading-5 transition-colors',
            !category
              ? 'border-primary font-semibold text-primary'
              : 'border-transparent text-[#6B7280] hover:text-[#111827]',
          )}
        >
          Tất cả bài viết{meta ? ` (${meta.total})` : ''}
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => updateParams({ category: cat === category ? null : cat })}
            aria-pressed={category === cat}
            className={cn(
              '-mb-px shrink-0 border-b-2 pb-3 text-[13px] leading-5 whitespace-nowrap transition-colors',
              category === cat
                ? 'border-primary font-semibold text-primary'
                : 'border-transparent text-[#6B7280] hover:text-[#111827]',
            )}
          >
            {categoryLabel(cat)}
          </button>
        ))}
      </div>

      {/* Search — không có trong frame Figma nhưng giữ nguyên tính năng tra cứu
          bài viết (URL param `search` vẫn được server xử lý). */}
      <div className="mt-4 flex justify-end">
        <div className="relative w-full sm:w-64">
          <Search
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#9CA3AF]"
            aria-hidden="true"
            focusable="false"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm bài viết..."
            aria-label="Tìm bài viết"
            className="h-10 rounded-lg border-[#E5E7EB] bg-white pl-9 text-sm"
          />
        </div>
      </div>

      {/* Featured lead article */}
      {!loading && lead && (
        <section className="mt-8">
          <article className="group grid overflow-hidden rounded-lg bg-[#F9FAFB] lg:grid-cols-2">
            <Link
              to={`/tin-tuc/${lead.slug}`}
              className="relative block aspect-[660/400] overflow-hidden bg-[#F1F3F4]"
              aria-label={lead.title}
              tabIndex={-1}
            >
              {lead.thumbnail ? (
                <img
                  src={resolveImageUrl(lead.thumbnail)}
                  alt={lead.title}
                  className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              ) : (
                <span className="flex size-full items-center justify-center text-gray-300">
                  <Newspaper className="size-12" aria-hidden="true" focusable="false" />
                </span>
              )}
            </Link>

            <div className="flex flex-col justify-center p-6 md:p-10">
              <p className="text-[11px] font-bold tracking-[0.12em] text-primary uppercase">
                Bài viết nổi bật · {categoryLabel(lead.category)}
              </p>
              <h2 className="mt-3 text-[24px] leading-tight font-bold text-[#111827] transition-colors group-hover:text-primary md:text-[30px]">
                <Link to={`/tin-tuc/${lead.slug}`}>{lead.title}</Link>
              </h2>
              {lead.excerpt && (
                <p className="mt-4 line-clamp-3 text-[13px] leading-relaxed text-gray-600">
                  {lead.excerpt}
                </p>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-2 text-[12px] leading-5 text-[#6B7280]">
                <span>{formatDate(lead.publishedAt || lead.createdAt)}</span>
                {estimateReadMinutes(lead.content) > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{estimateReadMinutes(lead.content)} phút đọc</span>
                  </>
                )}
              </div>
              <div className="mt-6">
                <Link
                  to={`/tin-tuc/${lead.slug}`}
                  className="bg-primary hover:bg-primary/90 inline-flex items-center gap-2 rounded-lg px-5 py-3 text-[13px] font-bold text-white transition-colors"
                >
                  Khám phá chuyên đề
                  <ArrowRight className="size-4" aria-hidden="true" focusable="false" />
                </Link>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Loading skeleton */}
      {loading && (
        <section className="mt-8">
          <div className="mb-6 h-7 w-48 animate-pulse rounded bg-[#F1F3F4]" />
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-lg bg-[#F1F3F4]" />
            ))}
          </div>
        </section>
      )}

      {/* Empty state */}
      {!loading && news.length === 0 && (
        <div className="mt-10">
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
        </div>
      )}

      {/* Article grid */}
      {!loading && grid.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[22px] leading-8 font-bold text-[#111827]">Tất cả bài viết</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {grid.map((item) => (
              <NewsCard key={item._id} item={item} />
            ))}
          </div>
          {meta && (
            <p className="mt-6 text-[12px] leading-5 text-[#6B7280]">
              Hiển thị {news.length} trên {meta.total} bài viết
            </p>
          )}
        </section>
      )}

      {meta && (
        <div className="mt-8">
          <Pagination meta={meta} onPageChange={(p) => updateParams({ page: String(p) })} />
        </div>
      )}
    </div>
  )
}

function NewsCard({ item }: { item: News }) {
  const minutes = estimateReadMinutes(item.content)

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-shadow duration-300 hover:shadow-[0_10px_30px_rgba(17,24,39,0.08)]">
      <Link
        to={`/tin-tuc/${item.slug}`}
        className="relative block aspect-[5/3] overflow-hidden bg-[#F6F7F8]"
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
            <Newspaper className="size-8" aria-hidden="true" focusable="false" />
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="line-clamp-1 text-[10px] font-semibold tracking-[0.12em] text-[#6B7280] uppercase">
            {categoryLabel(item.category)}
          </span>
          {minutes > 0 && (
            <span className="shrink-0 text-[11px] leading-4 text-[#9CA3AF]">
              {minutes} phút đọc
            </span>
          )}
        </div>

        <h3 className="mt-2 line-clamp-2 text-[17px] leading-6 font-bold text-[#111827]">
          <Link to={`/tin-tuc/${item.slug}`} className="transition-colors hover:text-primary">
            {item.title}
          </Link>
        </h3>

        {item.excerpt && (
          <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-[#6B7280]">{item.excerpt}</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <span className="text-[11px] leading-4 text-[#9CA3AF]">
            {formatDate(item.publishedAt || item.createdAt)}
          </span>
          <Link
            to={`/tin-tuc/${item.slug}`}
            className="inline-flex h-9 items-center rounded-lg border border-[#E5E7EB] px-4 text-[12px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary"
          >
            Đọc tiếp
          </Link>
        </div>
      </div>
    </article>
  )
}
