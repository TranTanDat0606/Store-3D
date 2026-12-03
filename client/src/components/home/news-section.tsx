import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, ImageOff } from 'lucide-react'
import type { News } from '@/types'
import { formatDate, resolveImageUrl } from '@/lib'

interface NewsSectionProps {
  articles: News[]
}

/**
 * "Tin tức" — a magazine layout driven by the real `GET /api/news` feed
 * (newest first): one large featured article beside four compact rows on
 * desktop, and the featured article stacked above the rows on mobile.
 *
 * `articles[0]` (latest / featured) is never repeated in the small list, and
 * the section adapts when fewer than five posts exist — no placeholder cards
 * are ever rendered.
 */
export function NewsSection({ articles }: NewsSectionProps) {
  if (articles.length === 0) return null

  const [featured, ...rest] = articles
  const smallArticles = rest.slice(0, 4)

  return (
    <section className="pb-16 lg:pb-12" aria-labelledby="home-news-title">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="mb-7 flex items-end justify-between gap-6 lg:mb-5">
          <div>
            <h2
              id="home-news-title"
              className="text-[24px] font-extrabold tracking-tight text-[#111827] lg:text-[24px]"
            >
              Tin tức
            </h2>
            <p className="mt-1 text-[13px] text-gray-500">
              Những câu chuyện mới nhất từ vũ trụ mô hình
            </p>
          </div>
          <Link
            to="/tin-tuc"
            className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-primary transition-colors hover:text-primary/80"
          >
            Xem tất cả
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {smallArticles.length === 0 ? (
          <div className="max-w-3xl">
            <FeaturedArticle article={featured} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-5">
            <FeaturedArticle article={featured} />
            <div className="flex flex-col gap-4 lg:gap-2.5">
              {smallArticles.map((article) => (
                <NewsRow key={article._id} article={article} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function FeaturedArticle({ article }: { article: News }) {
  const published = article.publishedAt ?? article.createdAt

  return (
    <article className="group flex h-full flex-col">
      <Link
        to={`/tin-tuc/${article.slug}`}
        className="relative block aspect-square overflow-hidden rounded-xl bg-[#F4F5F7] lg:aspect-[16/9]"
        aria-label={article.title}
        tabIndex={-1}
      >
        {article.thumbnail ? (
          <img
            src={resolveImageUrl(article.thumbnail)}
            alt={article.title}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
            }}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-gray-300">
            <ImageOff className="size-10" />
          </span>
        )}
      </Link>

      <div className="mt-4 flex flex-col lg:mt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-500 lg:gap-x-2.5 lg:text-[10.5px]">
          <span className="font-semibold tracking-[0.12em] text-primary uppercase">
            {article.category || 'Tin tức'}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5 lg:size-3" />
            {formatDate(published)}
          </span>
        </div>

        <h3 className="mt-2 line-clamp-2 text-[20px] leading-snug font-bold text-[#111827] lg:mt-1.5 lg:text-[19px]">
          <Link to={`/tin-tuc/${article.slug}`} className="transition-colors hover:text-primary">
            {article.title}
          </Link>
        </h3>

        {article.excerpt && (
          <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-gray-500 lg:mt-1.5 lg:text-[12.5px] lg:leading-snug">
            {article.excerpt}
          </p>
        )}
      </div>
    </article>
  )
}

function NewsRow({ article }: { article: News }) {
  const published = article.publishedAt ?? article.createdAt

  return (
    <article className="group flex flex-1 items-center gap-4 rounded-xl border border-[#E5E7EB] bg-white p-3 transition-shadow duration-300 hover:shadow-[0_10px_30px_rgba(17,24,39,0.08)] lg:gap-3 lg:p-2.5">
      <Link
        to={`/tin-tuc/${article.slug}`}
        className="relative block aspect-square w-24 shrink-0 overflow-hidden rounded-lg bg-[#F4F5F7] sm:w-32 lg:w-20"
        aria-label={article.title}
        tabIndex={-1}
      >
        {article.thumbnail ? (
          <img
            src={resolveImageUrl(article.thumbnail)}
            alt={article.title}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
            }}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-gray-300">
            <ImageOff className="size-6" />
          </span>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <span className="line-clamp-1 text-[10px] font-semibold tracking-[0.12em] text-primary uppercase">
          {article.category || 'Tin tức'}
        </span>
        <h3 className="mt-1 line-clamp-2 text-[14px] leading-snug font-bold text-[#111827] sm:text-[15px] lg:text-[13.5px]">
          <Link to={`/tin-tuc/${article.slug}`} className="transition-colors hover:text-primary">
            {article.title}
          </Link>
        </h3>
        {article.excerpt && (
          <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-gray-500 lg:line-clamp-1 lg:text-[11.5px]">
            {article.excerpt}
          </p>
        )}
        <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-gray-500 lg:mt-1 lg:text-[10.5px]">
          <CalendarDays className="size-3.5 lg:size-3" />
          {formatDate(published)}
        </span>
      </div>
    </article>
  )
}
