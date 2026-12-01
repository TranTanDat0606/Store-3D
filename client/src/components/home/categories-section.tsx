import { Link } from 'react-router-dom'
import { ArrowRight, Layers } from 'lucide-react'
import type { Category } from '@/types'
import { resolveImageUrl } from '@/lib'

interface CategoriesSectionProps {
  categories: Category[]
}

/**
 * "Khám phá theo chủ đề" from the Figma `home` frames: a heading row with a red
 * "Xem tất cả →" link and three bordered cards (media on top, uppercase kicker,
 * title and a red "Khám phá ngay →" affordance).
 *
 * Data is the real `GET /api/categories/all` list (productCount comes from the
 * API), capped at the three cards the design shows.
 */
export function CategoriesSection({ categories }: CategoriesSectionProps) {
  if (categories.length === 0) return null

  const shown = categories.slice(0, 3)

  return (
    <section className="pb-14 lg:pb-16">
      <div className="mx-auto max-w-[1520px] px-4 sm:px-6 lg:px-10">
        <div className="mb-7 flex items-end justify-between gap-6">
          <div>
            <h2 className="text-[24px] font-extrabold tracking-tight text-[#111827] lg:text-[30px]">
              Khám phá theo chủ đề
            </h2>
            <p className="mt-1 text-[13px] text-gray-500">
              Tìm mảnh ghép tiếp theo cho bộ sưu tập của bạn.
            </p>
          </div>
          <Link
            to="/san-pham"
            className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-primary transition-colors hover:text-primary/80"
          >
            Xem tất cả
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {shown.map((category) => (
            <CategoryCard key={category._id} category={category} />
          ))}
        </div>
      </div>
    </section>
  )
}

function CategoryCard({ category }: { category: Category }) {
  return (
    <Link
      to={`/san-pham?categorySlug=${category.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-shadow duration-300 hover:shadow-[0_10px_30px_rgba(17,24,39,0.08)]"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-[#F6F7F8]">
        {category.image ? (
          <img
            src={resolveImageUrl(category.image)}
            alt={category.name}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
            }}
            className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-gray-300">
            <Layers className="size-9" />
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <span className="text-[10px] font-semibold tracking-[0.12em] text-gray-500 uppercase">
          {typeof category.productCount === 'number'
            ? `${category.productCount.toLocaleString('vi-VN')} sản phẩm`
            : 'Bộ sưu tập'}
        </span>
        <span className="mt-1.5 line-clamp-2 text-[15px] font-bold text-[#111827]">{category.name}</span>
        <span className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-primary">
          Khám phá ngay
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  )
}
