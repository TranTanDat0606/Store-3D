import { useState } from 'react'
import { ChevronDown, MessageSquare, MessageSquareText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib'
import { RatingSummary } from '@/components/review/rating-summary'
import { ReviewCard } from '@/components/review/review-card'
import type { Product, Review, ReviewEligibility } from '@/types'

interface ProductTabsProps {
  product: Product
  reviews: Review[]
  reviewEligibility: ReviewEligibility | null
  isAuthenticated: boolean
  hasMoreReviews: boolean
  onLoadMoreReviews: () => void
  onLoginClick: () => void
}

/*
 * Plan 3 T6 — sections follow frame `26:565`: "Mô tả sản phẩm", "Thông tin
 * sản phẩm", "Đánh giá (N)" (N = reviewCount thật từ API). Spec rows = real
 * Product fields only. Omitted screen spec rows (không có field backing,
 * không bịa): "Trọng lượng tượng", "Thời gian in & xử lý tia UV", "Quy trình
 * sơn hoàn thiện", "Nơi sản xuất (Xưởng chế tác ...)".
 *
 * Layout: all three sections are ALWAYS visible, stacked vertically in the
 * fixed order Mô tả → Thông tin → Đánh giá. No tab state / no click-to-switch.
 * Reviews = READ list (existing reviewApi.listByProduct pagination kept);
 * WRITE form = Plan 4 (route /danh-gia/:slug, untouched here).
 */
export function ProductTabs({
  product,
  reviews,
  reviewEligibility,
  isAuthenticated,
  hasMoreReviews,
  onLoadMoreReviews,
  onLoginClick,
}: ProductTabsProps) {
  const [descriptionExpanded, setDescriptionExpanded] = useState(false)

  const isLongDescription = (product.description?.length ?? 0) > 300
  const categoryName = typeof product.category === 'object' && product.category ? product.category.name : '—'

  /* Real API fields only — no fabricated spec rows. */
  const specRows: [string, string][] = [
    ['Tên sản phẩm', product.name],
    ['Chủ đề', categoryName],
    ['Vật liệu', product.material || '—'],
    ['Công nghệ in', product.printerType || '—'],
    ['Kích thước', product.size || '—'],
    ['Mã sản phẩm', product.slug],
    ['Trạng thái', product.stock > 0 ? 'Còn hàng' : 'Hết hàng'],
  ]

  return (
    <div className="mt-12 space-y-10 sm:space-y-12">
      {/* 1. Mô tả sản phẩm */}
      <section
        id="product-description"
        aria-labelledby="product-description-heading"
        className="scroll-mt-28"
      >
        <h2
          id="product-description-heading"
          className="text-[20px] leading-7 font-bold text-[#111827] sm:text-[22px] sm:leading-8"
        >
          Mô tả sản phẩm
        </h2>
        <div className="mt-4 max-w-4xl">
          {product.description ? (
            <>
              <p
                className={cn(
                  'text-[14px] leading-7 whitespace-pre-line text-[#4B5563]',
                  isLongDescription && !descriptionExpanded && 'line-clamp-[6]',
                )}
              >
                {product.description}
              </p>
              {isLongDescription && (
                <Button
                  variant="link"
                  className="text-primary mt-1 flex items-center gap-1 px-0 text-[13px] font-semibold"
                  onClick={() => setDescriptionExpanded((v) => !v)}
                >
                  <ChevronDown
                    className={cn('size-4 transition-transform', descriptionExpanded && 'rotate-180')}
                  />
                  {descriptionExpanded ? 'Thu gọn' : 'Xem thêm'}
                </Button>
              )}
            </>
          ) : (
            <p className="text-[14px] leading-7 text-[#6B7280]">
              Chưa có mô tả cho sản phẩm này.
            </p>
          )}
        </div>
      </section>

      {/* 2. Thông tin sản phẩm */}
      <section
        id="product-specs"
        aria-labelledby="product-specs-heading"
        className="scroll-mt-28 border-t border-[#E5E7EB] pt-8"
      >
        <h2
          id="product-specs-heading"
          className="text-[20px] leading-7 font-bold text-[#111827] sm:text-[22px] sm:leading-8"
        >
          Thông tin sản phẩm
        </h2>
        <div className="mt-4 max-w-4xl rounded-xl bg-[#F3F4F6] p-5 sm:p-6">
          <dl className="grid gap-x-10 gap-y-3 text-[13px] leading-5 sm:grid-cols-2">
            {specRows.map(([label, value]) => (
              <div key={label} className="flex items-start justify-between gap-4">
                <dt className="text-[#6B7280]">{label}</dt>
                <dd className="text-right font-semibold text-[#111827]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 3. Đánh giá — READ only from existing API; write CTA in RatingSummary = existing Plan-4-route link */}
      <section
        id="product-reviews"
        aria-labelledby="product-reviews-heading"
        className="scroll-mt-28 border-t border-[#E5E7EB] pt-8"
      >
        <h2
          id="product-reviews-heading"
          className="text-[20px] leading-7 font-bold text-[#111827] sm:text-[22px] sm:leading-8"
        >
          Đánh giá{' '}
          <span className="font-medium text-[#6B7280]">({product.reviewCount})</span>
        </h2>

        <div className="mt-5 grid gap-8 lg:grid-cols-[280px_1fr]">
          <RatingSummary
            rating={product.rating}
            reviewCount={product.reviewCount}
            reviews={reviews}
            eligibility={reviewEligibility}
            isAuthenticated={isAuthenticated}
            productSlug={product.slug}
            onLoginClick={onLoginClick}
          />

          <div className="space-y-6">
            {reviews.length === 0 ? (
              <div className="text-muted-foreground flex flex-col items-center gap-3 rounded-xl border border-dashed py-12 text-center text-sm">
                <MessageSquare className="size-10" />
                <p>Chưa có đánh giá nào cho sản phẩm này.</p>
              </div>
            ) : (
              <>
                {reviews.map((review) => (
                  <ReviewCard key={review._id} review={review} id={`review-${review._id}`} />
                ))}
                {hasMoreReviews && (
                  <Button variant="outline" className="w-full" onClick={onLoadMoreReviews}>
                    <MessageSquareText className="size-4" />
                    Xem thêm đánh giá
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
