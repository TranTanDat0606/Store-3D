import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { productApi } from '@/services'
import { ProductCard } from '@/components/product/product-card'
import { ProductGridSkeleton } from '@/components/product/product-card-skeleton'
import { EmptyState } from '@/components/common/empty-state'
import type { Category, Product } from '@/types'

interface BestSellersSectionProps {
  categories: Category[]
}

/**
 * "Hot Sale" showcase: the four best-selling active products, one row on
 * desktop. Data is the real `GET /api/products?sort=best-selling` aggregate
 * (no hardcoded products) limited to four. Cards reuse the shared
 * `ProductCard` so price, original price, discount badge and add-to-cart
 * behaviour stay identical to the rest of the storefront.
 */
export function BestSellersSection({ categories: _categories }: BestSellersSectionProps) {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    productApi
      .list({ sort: 'best-selling', status: 'active', limit: 4 })
      .then((result) => {
        if (!cancelled) setProducts(result.data ?? [])
      })
      .catch(() => {
        if (!cancelled) setProducts([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section className="pb-14 lg:pb-16" aria-labelledby="home-hot-sale-title">
      <div className="mx-auto max-w-[1520px] px-4 sm:px-6 lg:px-10">
        <div className="mb-7 flex items-end justify-between gap-6">
          <div>
            <h2
              id="home-hot-sale-title"
              className="text-[24px] font-extrabold tracking-tight text-[#111827] lg:text-[30px]"
            >
              Hot Sale
            </h2>
            <p className="mt-1 text-[13px] text-gray-500">
              Được các nhà thiết kế và chúng tôi tuyển chọn kỹ lưỡng
            </p>
          </div>
          <Link
            to="/san-pham?sort=best-selling"
            className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-primary transition-colors hover:text-primary/80"
          >
            Xem tất cả
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {loading ? (
          <ProductGridSkeleton
            count={4}
            className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          />
        ) : products.length === 0 ? (
          <EmptyState
            title="Chưa có sản phẩm"
            description="Hiện chưa có sản phẩm nào để hiển thị. Vui lòng quay lại sau nhé."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {products.map((product, i) => (
              <ProductCard key={product._id} product={product} index={i} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
