import { useEffect, useState, lazy, Suspense, useCallback } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { productApi, reviewApi } from '@/services'
import { useAuth } from '@/contexts/AuthContext'
const LoginPromptDialog = lazy(() => import('@/components/auth/login-prompt-dialog').then(m => ({ default: m.LoginPromptDialog })))
import { ProductCard } from '@/components/product/product-card'
import { ProductCardSkeleton } from '@/components/product/product-card-skeleton'
import { Breadcrumb } from '@/components/common/breadcrumb'
import { Button } from '@/components/ui/button'
import { ProductGallery } from '@/components/product/product-gallery'
import { ProductGalleryMobile } from '@/components/product/product-gallery-mobile'
import { PurchasePanel } from '@/components/product/purchase-panel'
import { MobilePurchaseBar } from '@/components/product/mobile-purchase-bar'
import { ProductTabs } from '@/components/product/product-tabs'
import { usePurchasePanel } from '@/components/product/use-purchase-panel'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Product, Review, ReviewEligibility } from '@/types'

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  const { isAuthenticated } = useAuth()

  const [product, setProduct] = useState<Product | null>(null)
  const [related, setRelated] = useState<Product[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [networkError, setNetworkError] = useState(false)
  const [reviewEligibility, setReviewEligibility] = useState<ReviewEligibility | null>(null)

  // Dynamic title: product name once loaded, fallback while loading/404.
  useDocumentTitle(product?.name ?? 'Sản phẩm')

  const highlightReviewId = searchParams.get('review')

  const purchaseState = usePurchasePanel(product)

  useEffect(() => {
    if (!product || !isAuthenticated) {
      setReviewEligibility(null)
      return
    }
    let cancelled = false
    reviewApi
      .me(product._id)
      .then((el) => {
        if (!cancelled) setReviewEligibility(el)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [product, isAuthenticated])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setNotFound(false)
    setNetworkError(false)
    setProduct(null)
    setReviews([])

    if (!slug) {
      setNotFound(true)
      setLoading(false)
      return
    }

    productApi
      .getBySlug(slug)
      .then(async (p) => {
        if (cancelled) return
        setProduct(p)
        const [rel, revs] = await Promise.all([
          productApi.related(p._id, 4),
          reviewApi.listByProduct(p._id, { limit: 6 }),
        ])
        if (cancelled) return
        setRelated(rel)
        setReviews(revs.data)
      })
      .catch(() => {
        if (!cancelled) setNotFound(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  const scrollToReview = useCallback(() => {
    if (!highlightReviewId || reviews.length === 0) return
    const timer = setTimeout(() => {
      const el = document.getElementById(`review-${highlightReviewId}`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        el.classList.add('ring-2', 'ring-primary', 'ring-offset-2', 'rounded-lg')
        setTimeout(() => {
          el.classList.remove('ring-2', 'ring-primary', 'ring-offset-2', 'rounded-lg')
        }, 2000)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [highlightReviewId, reviews])

  useEffect(() => {
    const cleanup = scrollToReview()
    return cleanup
  }, [scrollToReview])

  const category = typeof product?.category === 'object' ? product.category : null

  // Loading state
  if (loading) {
    return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Desktop skeleton */}
        <div className="hidden gap-8 lg:grid lg:grid-cols-5 lg:gap-7">
          <div className="lg:col-span-3">
            <div className="bg-muted aspect-square animate-pulse rounded-2xl" />
            <div className="mt-4 flex gap-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="bg-muted size-20 animate-pulse rounded-lg" />
              ))}
            </div>
          </div>
          <div className="space-y-4 lg:col-span-2">
            <div className="bg-muted h-4 w-32 animate-pulse rounded" />
            <div className="bg-muted h-8 w-2/3 animate-pulse rounded" />
            <div className="bg-muted h-4 w-full animate-pulse rounded" />
            <div className="bg-muted h-4 w-3/4 animate-pulse rounded" />
            <div className="bg-muted h-12 w-48 animate-pulse rounded-xl" />
          </div>
        </div>
        {/* Mobile skeleton */}
        <div className="block space-y-4 lg:hidden">
          <div className="bg-muted aspect-square animate-pulse rounded-2xl" />
          <div className="bg-muted h-4 w-32 animate-pulse rounded" />
          <div className="bg-muted h-8 w-2/3 animate-pulse rounded" />
          <div className="bg-muted h-4 w-full animate-pulse rounded" />
        </div>
        {/* Stacked content skeleton */}
        <div className="mt-12 space-y-10">
          <div className="space-y-3">
            <div className="bg-muted h-6 w-40 animate-pulse rounded" />
            <div className="bg-muted h-4 w-full animate-pulse rounded" />
            <div className="bg-muted h-4 w-11/12 animate-pulse rounded" />
            <div className="bg-muted h-4 w-3/4 animate-pulse rounded" />
          </div>
          <div className="space-y-3 border-t pt-8">
            <div className="bg-muted h-6 w-48 animate-pulse rounded" />
            <div className="bg-muted h-40 animate-pulse rounded-xl" />
          </div>
          <div className="space-y-3 border-t pt-8">
            <div className="bg-muted h-6 w-32 animate-pulse rounded" />
            <div className="bg-muted h-40 animate-pulse rounded-xl" />
          </div>
        </div>
        {/* Related skeleton */}
        <div className="mt-8">
          <div className="bg-muted mb-6 h-8 w-48 animate-pulse rounded" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    )
  }

  // Not found (404)
  if (notFound && !product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
          <AlertTriangle className="size-12 text-muted-foreground" />
          <h1 className="text-2xl font-bold">Không tìm thấy sản phẩm</h1>
          <p className="text-muted-foreground">Sản phẩm có thể đã bị xóa hoặc không tồn tại.</p>
          <Button asChild>
            <Link to="/san-pham">Quay lại cửa hàng</Link>
          </Button>
        </div>
      </div>
    )
  }

  // Network error
  if (networkError) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
          <AlertTriangle className="size-12 text-muted-foreground" />
          <h1 className="text-2xl font-bold">Đã có lỗi xảy ra</h1>
          <p className="text-muted-foreground">
            Không thể tải thông tin sản phẩm. Vui lòng thử lại.
          </p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => window.location.reload()}>
              Thử lại
            </Button>
            <Button asChild>
              <Link to="/san-pham">Quay lại cửa hàng</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (!product) return null

  // pb-32 (mobile): tránh sticky buy bar che nội dung/foot — per mobile-pdp screen
  return (
    <div className="mx-auto max-w-[1360px] px-4 pt-8 pb-32 sm:px-6 lg:px-10 lg:pb-6">
      <Breadcrumb
        className="mb-6"
        items={[
          ...(category
            ? [{ label: category.name, href: `/san-pham?categorySlug=${category.slug}` }]
            : [{ label: 'Cửa hàng', href: '/san-pham' }]),
          { label: product.name },
        ]}
      />

      <div className="gap-8 lg:grid lg:grid-cols-5 lg:gap-7">
        {/* Desktop gallery — hidden on mobile */}
        <div className="hidden lg:block lg:col-span-3">
          <ProductGallery product={product} />
        </div>

        {/* Mobile gallery + info panel — hidden on desktop */}
        <div className="block space-y-6 lg:hidden">
          <ProductGalleryMobile product={product} />
          {/* Info theo mobile-pdp: rating/giá/kho/thông số thật — CTA nằm ở sticky bar */}
          <PurchasePanel product={product} purchaseState={purchaseState} variant="mobile" />
        </div>

        {/* Desktop purchase panel — hidden on mobile */}
        <div className="hidden lg:block lg:col-span-2">
          <PurchasePanel product={product} purchaseState={purchaseState} />
        </div>
      </div>

      {/* Tabs */}
      <ProductTabs
        product={product}
        reviews={reviews}
        reviewEligibility={reviewEligibility}
        isAuthenticated={isAuthenticated}
        hasMoreReviews={reviews.length < product.reviewCount}
        onLoadMoreReviews={() => {
          if (!product) return
          const page = Math.floor(reviews.length / 6) + 1
          reviewApi
            .listByProduct(product._id, { limit: 6, page })
            .then((revs) => {
              setReviews((prev) => [...prev, ...(Array.isArray(revs?.data) ? revs.data : [])])
            })
            .catch(() => {})
        }}
        onLoginClick={() => purchaseState.setLoginOpen(true)}
      />

      {/* Related products — frame `26:565`: "Có thể bạn cũng thích" + 2-up tiles */}
      {related.length > 0 && (
        <section className="mt-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[24px] leading-8 font-bold text-[#111827] sm:text-[28px] lg:text-[26px]">
                Có thể bạn cũng thích
              </h2>
              <p className="mt-1 text-[14px] leading-6 text-[#6B7280]">
                Khám phá thêm những bộ mô hình trong bộ sưu tập
              </p>
            </div>
            <Link
              to={category ? `/san-pham?categorySlug=${category.slug}` : '/san-pham'}
              className="text-primary hover:text-primary/80 shrink-0 text-[13px] font-semibold"
            >
              Xem tất cả
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {related.map((p, i) => (
              <ProductCard key={p._id} product={p} index={i} variant="tile" />
            ))}
          </div>
        </section>
      )}

      {/* Mobile purchase bar — hidden on desktop */}
      <div className="block lg:hidden">
        <MobilePurchaseBar product={product} purchaseState={purchaseState} />
      </div>

      <Suspense fallback={null}>
        <LoginPromptDialog open={purchaseState.loginOpen} onOpenChange={purchaseState.setLoginOpen} />
      </Suspense>
    </div>
  )
}
