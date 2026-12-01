import { useRef, useState } from 'react'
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
  defaultTab?: TabId
}

type TabId = 'description' | 'specs' | 'reviews'

/*
 * Plan 3 T6 — nhãn tab theo screen pdp.html, cập nhật theo frame Figma
 * `26:565`: "Mô tả sản phẩm", "Thông tin sản phẩm", "Đánh giá (N)"
 * (N = reviewCount thật từ API). Spec rows = real Product fields only.
 * Omitted screen spec rows (không có field backing, không bịa):
 * "Trọng lượng tượng", "Thời gian in & xử lý tia UV", "Quy trình sơn hoàn
 * thiện", "Nơi sản xuất (Xưởng chế tác ...)".
 * Reviews tab = READ list (existing reviewApi.listByProduct pagination kept);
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
  defaultTab = 'description',
}: ProductTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>(defaultTab)
  const [descriptionExpanded, setDescriptionExpanded] = useState(false)

  // AC9 (#1): roving tabindex refs — arrow keys move focus AND activate (WAI-ARIA APG tabs).
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const focusTab = (index: number) => {
    const next = (index + tabs.length) % tabs.length // wrap around
    setActiveTab(tabs[next].id)
    tabRefs.current[next]?.focus()
  }

  const handleTabKeyDown = (e: React.KeyboardEvent, index: number) => {
    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault()
        focusTab(index + 1)
        break
      case 'ArrowLeft':
        e.preventDefault()
        focusTab(index - 1)
        break
      case 'Home':
        e.preventDefault()
        focusTab(0)
        break
      case 'End':
        e.preventDefault()
        focusTab(tabs.length - 1)
        break
    }
  }

  const tabs: { id: TabId; label: string }[] = [
    { id: 'description', label: 'Mô tả sản phẩm' },
    { id: 'specs', label: 'Thông tin sản phẩm' },
    { id: 'reviews', label: `Đánh giá (${product.reviewCount})` },
  ]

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

  const specCard = (
    <div className="h-fit rounded-xl bg-[#F3F4F6] p-6">
      {/* AC9 (#15): h2 (h1 is the PDP product title; no level skip). */}
      <h2 className="text-[15px] leading-6 font-bold text-[#111827]">Thông tin sản phẩm</h2>
      <dl className="mt-4 space-y-3 text-[13px] leading-5">
        {specRows.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-4">
            <dt className="text-[#6B7280]">{label}</dt>
            <dd className="text-right font-semibold text-[#111827]">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )

  return (
    <div className="mt-12">
      {/* Tab bar — frame `26:565`: flat text tabs, active = red underline.
          AC9 (#1): proper ARIA tabs — tablist/tab/tabpanel + roving tabindex + arrow keys. */}
      <div className="border-b border-[#E5E7EB]">
        <div role="tablist" aria-label="Thông tin sản phẩm" className="flex gap-7 overflow-x-auto">
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`product-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`product-tabpanel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              ref={(el) => {
                tabRefs.current[index] = el
              }}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={cn(
                '-mb-px max-w-full shrink-0 border-b-2 px-1 pt-1 pb-3 text-[14px] font-semibold whitespace-nowrap transition-colors',
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-[#6B7280] hover:text-[#111827]',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div
        className="pt-8"
        role="tabpanel"
        id={`product-tabpanel-${activeTab}`}
        aria-labelledby={`product-tab-${activeTab}`}
      >
        {/* Description — frame `26:565`: copy on the left, spec card on the right. */}
        {activeTab === 'description' && (
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div>
              <h2 className="text-[22px] leading-8 font-bold text-[#111827]">
                {product.name}
              </h2>
              {product.description ? (
                <div className="mt-4">
                  <p
                    className={cn(
                      'text-[14px] leading-7 whitespace-pre-line text-[#4B5563]',
                      isLongDescription && !descriptionExpanded && 'line-clamp-[8]',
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
                </div>
              ) : (
                <p className="mt-4 text-[14px] leading-7 text-[#6B7280]">
                  Chưa có mô tả cho sản phẩm này.
                </p>
              )}
            </div>

            {specCard}
          </div>
        )}

        {/* Specs — same real-fields card, single column */}
        {activeTab === 'specs' && <div className="max-w-xl">{specCard}</div>}

        {/* Reviews — READ only from existing API; write CTA in RatingSummary = existing Plan-4-route link */}
        {activeTab === 'reviews' && (
          <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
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
        )}
      </div>
    </div>
  )
}
