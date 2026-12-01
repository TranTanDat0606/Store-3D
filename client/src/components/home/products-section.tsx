import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, RefreshCw } from 'lucide-react'
import { productApi } from '@/services'
import { ProductCard } from '@/components/product/product-card'
import { ProductGridSkeleton } from '@/components/product/product-card-skeleton'
import { EmptyState } from '@/components/common/empty-state'
import { Button } from '@/components/ui/button'
import type { Product } from '@/types'

type LoadState = 'loading' | 'ready' | 'error'

/**
 * "Sản phẩm" grid — a real product shelf between the theme cards and the news
 * feed (requested home order). Data is `GET /api/products` (active only,
 * newest first); cards reuse the shared `ProductCard`. Loading / empty / error
 * each have an explicit render, and retry re-runs the real request.
 */
export function ProductsSection() {
  const [products, setProducts] = useState<Product[]>([])
  const [state, setState] = useState<LoadState>('loading')

  const load = useCallback(() => {
    let cancelled = false
    setState('loading')
    productApi
      .list({ status: 'active', limit: 8 })
      .then((result) => {
        if (cancelled) return
        setProducts(result.data ?? [])
        setState('ready')
      })
      .catch(() => {
        if (!cancelled) setState('error')
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => load(), [load])

  return (
    <section className="pb-14 lg:pb-16" aria-labelledby="home-products-title">
      <div className="mx-auto max-w-[1520px] px-4 sm:px-6 lg:px-10">
        <div className="mb-7 flex items-end justify-between gap-6">
          <div>
            <h2
              id="home-products-title"
              className="text-[24px] font-extrabold tracking-tight text-[#111827] lg:text-[30px]"
            >
              Sản phẩm
            </h2>
            <p className="mt-1 text-[13px] text-gray-500">
              Mô hình in 3D mới nhất, sẵn sàng cho bộ sưu tập của bạn
            </p>
          </div>
          <Link
            to="/san-pham"
            className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-primary transition-colors hover:text-primary/80"
          >
            Xem tất cả sản phẩm
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {state === 'loading' ? (
          <ProductGridSkeleton
            count={8}
            className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          />
        ) : state === 'error' ? (
          <div className="rounded-2xl border border-border bg-muted/30 px-6 py-10">
            <EmptyState
              title="Không tải được sản phẩm"
              description="Đã có lỗi khi kết nối máy chủ. Vui lòng thử lại."
            />
            <div className="mt-4 flex justify-center">
              <Button variant="outline" size="sm" onClick={() => void load()}>
                <RefreshCw className="size-4" />
                Thử lại
              </Button>
            </div>
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            title="Chưa có sản phẩm"
            description="Hiện chưa có sản phẩm nào để hiển thị. Vui lòng quay lại sau nhé."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 lg:gap-6">
            {products.map((product, i) => (
              <ProductCard key={product._id} product={product} index={i} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
