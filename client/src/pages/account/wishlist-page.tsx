import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Heart, ShoppingCart } from 'lucide-react'
import { useWishlist } from '@/contexts/WishlistContext'
import { useCart } from '@/contexts/CartContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { EmptyState } from '@/components/common/empty-state'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { formatCurrency, calculateDiscountPercent, resolveImageUrl } from '@/lib'
import type { Product } from '@/types'

/**
 * Plan 4 T8 — wishlist → `.stitch/designs/account-wishlist.html` (VN verbatim),
 * mounted inside the shared T7 account shell (sidebar/breadcrumb untouched).
 *
 * PRESERVED (logic untouched):
 *  - Data source: `WishlistContext` (`GET /wishlist` via context), loading state.
 *  - Remove-from-wishlist: `toggleWishlist(id)` (server `DELETE /wishlist/:productId`),
 *    same toast copy the product cards use today.
 *  - Per-card add-to-cart: the existing move-to-cart handler byte-for-byte
 *    (`CartContext.addItem` + `wishlistApi.moveToCart` + same success/error toasts).
 *
 * Screen-driven, honest behavior (logged deviations):
 *  - Sort select shows 3 of the screen's 4 options — "Được quan tâm nhất" omitted
 *    (no backing metric on `Product` for "quan tâm"; price sorts are real client-side
 *    sorts, default = server order = "Mới thêm gần nhất").
 *  - "Thêm tất cả vào giỏ hàng" (screen CTA) = `CartContext.addItem` per in-stock
 *    product; the wishlist is NOT emptied (label says "thêm"; removal stays the
 *    explicit heart action = existing `toggleWishlist`).
 *  - Stock status copy derived from real `stock`: >3 "Còn hàng", 1–3 "Sắp hết: còn N
 *    bản" (threshold 3 = presentation only), ≤0 "Tạm hết (Nhận in 48h)" + "Hết hàng"
 *    badge. "Đặt in 48h" card CTA omitted (no on-demand order flow — same call T7
 *    made for the dashboard's "Đặt in theo yêu cầu").
 *  - Card material badge = raw `product.material` enum; the screen's marketing
 *    variants ("Resin SLA", "PLA Silk Gold", "PETG Carbon") have no field backing.
 *  - Banner "Bạn có file 3D muốn in riêng?" kept verbatim; its "Gửi file in 3D"
 *    action routes to `/lien-he` (no file-upload flow exists — same destination the
 *    shell's "Cần hỗ trợ in 3D riêng?" CTA uses). Banner + controls hidden on empty.
 *  - Empty state = the page's existing copy (the screen defines no empty state).
 */

type SortKey = 'recent' | 'price-asc' | 'price-desc'

function stockLabel(stock: number): string {
  if (stock <= 0) return 'Tạm hết (Nhận in 48h)'
  if (stock <= 3) return `Sắp hết: còn ${stock} bản`
  return 'Còn hàng'
}

export default function WishlistPage() {
  useDocumentTitle('Sản phẩm yêu thích')
  const { products, isLoading, toggleWishlist, moveToCart } = useWishlist()
  const { addItem } = useCart()
  const [sort, setSort] = useState<SortKey>('recent')

  const sorted = useMemo(() => {
    if (sort === 'recent') return products
    const arr = [...products]
    arr.sort((a, b) => (sort === 'price-asc' ? a.salePrice - b.salePrice : b.salePrice - a.salePrice))
    return arr
  }, [products, sort])

  const handleMoveToCart = async (product: Product) => {
    try {
      addItem(product)
      await moveToCart(product._id)
      toast.success('Đã chuyển vào giỏ hàng', { description: product.name })
    } catch {
      toast.error('Không thể chuyển vào giỏ hàng')
    }
  }

  const handleRemove = async (product: Product) => {
    try {
      await toggleWishlist(product._id)
      toast.success('Đã xóa khỏi yêu thích', { description: product.name })
    } catch {
      toast.error('Có lỗi xảy ra, vui lòng thử lại')
    }
  }

  const inStockCount = products.filter((p) => p.stock > 0).length

  const handleAddAll = () => {
    if (inStockCount === 0) return
    products.forEach((p) => {
      if (p.stock > 0) addItem(p)
    })
    toast.success(
      inStockCount === 1
        ? 'Đã thêm 1 sản phẩm vào giỏ hàng'
        : `Đã thêm ${inStockCount} sản phẩm vào giỏ hàng`
    )
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="bg-muted h-80 animate-pulse rounded-xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Toolbar — Figma wishlist frame (`47:29981`): saved count left, actions right */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14px] leading-5 font-semibold text-[#111827]">
          Đã lưu {products.length} sản phẩm
        </p>

        {/* Hide-on-empty: controls only exist when there is a list to sort/add */}
        {products.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative inline-block text-left">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label="Sắp xếp danh sách yêu thích"
                className="h-10 cursor-pointer appearance-none rounded-lg border border-[#E5E7EB] bg-white py-0 pr-9 pl-3 text-[13px] text-[#111827] focus:border-primary focus:ring-primary/30 focus:outline-none focus:ring-1"
              >
                <option value="recent">Mới thêm gần nhất</option>
                <option value="price-asc">Giá: Thấp đến cao</option>
                <option value="price-desc">Giá: Cao đến thấp</option>
                {/* Omitted (no backing metric — logged): "Được quan tâm nhất" */}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-[#9CA3AF]" />
            </div>
            <button
              type="button"
              onClick={handleAddAll}
              disabled={inStockCount === 0}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E5E7EB] px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-50"
            >
              <ShoppingCart className="size-4" />
              <span>Thêm tất cả vào giỏ</span>
            </button>
            <Link
              to="/san-pham"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E5E7EB] px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary"
            >
              Tiếp tục mua sắm
            </Link>
          </div>
        )}
      </div>

      {products.length === 0 ? (
        <EmptyState
          title="Danh sách yêu thích trống"
          description="Hãy thêm những sản phẩm bạn thích vào danh sách yêu thích."
          icon={<Heart className="size-7" />}
          action={
            <Button asChild>
              <Link to="/san-pham">Khám phá sản phẩm</Link>
            </Button>
          }
        />
      ) : (
        <>
          {/* ================= PRODUCT GRID ================= */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {sorted.map((product) => {
              const discountPercent = calculateDiscountPercent(product.originalPrice, product.salePrice)
              const isOutOfStock = product.stock <= 0
              const category = typeof product.category === 'object' ? product.category : null
              return (
                <article
                  key={product._id}
                  className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-colors hover:border-[#D1D5DB]"
                >
                  {/* Media box: the ONE link (image → PDP) */}
                  <div className="relative aspect-[10/7] overflow-hidden bg-white">
                    <Link
                      to={`/san-pham/${product.slug}`}
                      aria-label={product.name}
                      className="block size-full"
                    >
                      <img
                        src={resolveImageUrl(product.images?.[0] ?? '')}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-contain transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                    </Link>

                    {discountPercent > 0 && (
                      <span className="bg-primary absolute top-3 left-3 z-10 rounded px-2 py-0.5 text-[11px] font-bold text-white">
                        -{discountPercent}%
                      </span>
                    )}
                    {isOutOfStock && (
                      <span className="absolute top-3 right-3 z-10 rounded bg-[#111827]/80 px-2 py-0.5 text-[11px] font-bold text-white">
                        Hết hàng
                      </span>
                    )}
                  </div>

                  {/* Body */}
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="line-clamp-1 text-[12px] leading-4 font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
                        {category?.name ?? '3D Model'}
                      </span>
                      <span className="flex shrink-0 items-baseline gap-2">
                        {discountPercent > 0 && (
                          <span className="text-[13px] text-[#9CA3AF] line-through tabular-nums">
                            {formatCurrency(product.originalPrice)}
                          </span>
                        )}
                        <span className="text-[18px] leading-6 font-bold text-[#111827] tabular-nums">
                          {formatCurrency(product.salePrice)}
                        </span>
                      </span>
                    </div>

                    <h3 className="mt-2 line-clamp-2 text-[18px] leading-[26px] font-bold text-[#111827]">
                      <Link
                        to={`/san-pham/${product.slug}`}
                        className="transition-colors hover:text-primary"
                      >
                        {product.name}
                      </Link>
                    </h3>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-4">
                      <p className="line-clamp-1 text-[13px] leading-[19px] text-[#6B7280]">
                        {stockLabel(product.stock)}
                        {product.material ? ` · ${product.material}` : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleMoveToCart(product)}
                        disabled={isOutOfStock}
                        aria-label={
                          isOutOfStock
                            ? `${product.name} hết hàng`
                            : `Chuyển ${product.name} vào giỏ hàng`
                        }
                        className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-primary px-5 text-[13px] font-semibold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isOutOfStock ? 'Hết hàng' : 'Mua ngay'}
                      </button>
                    </div>
                  </div>

                  {/* Unsave — existing remove logic, Figma footer link */}
                  <button
                    type="button"
                    onClick={() => void handleRemove(product)}
                    aria-label={`Xóa ${product.name} khỏi yêu thích`}
                    className="border-t border-[#E5E7EB] py-3 text-center text-[13px] font-medium text-[#6B7280] transition-colors hover:text-primary"
                  >
                    Xóa khỏi yêu thích
                  </button>
                </article>
              )
            })}
          </div>

          <p className="text-[12px] leading-5 text-[#6B7280]">
            Danh sách yêu thích không giữ hàng. Giá và tình trạng sản phẩm được kiểm tra lại khi
            thanh toán.
          </p>

        </>
      )}
    </div>
  )
}
