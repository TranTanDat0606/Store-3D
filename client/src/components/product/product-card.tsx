import { Link } from 'react-router-dom'
import { Heart, ImageOff } from 'lucide-react'
import { memo, useState, lazy, Suspense } from 'react'
import { useCart } from '@/contexts/CartContext'
const LoginPromptDialog = lazy(() => import('@/components/auth/login-prompt-dialog').then(m => ({ default: m.LoginPromptDialog })))
import { useWishlist } from '@/contexts/WishlistContext'
import { useAuth } from '@/contexts/AuthContext'
import { cn, formatCurrency, calculateDiscountPercent, resolveImageUrl } from '@/lib'
import { toast } from 'sonner'
import { toastAddedToCart } from '@/lib/toast-progress'
import type { Product } from '@/types'
import { motion } from 'framer-motion'

interface ProductCardProps {
  product: Product
  index?: number
  hideAddToCart?: boolean
  rank?: 1 | 2 | 3
  /**
   * `default` = Figma "Sale card / Desktop" (440×495, stacked details).
   * `tile`    = the compact tile used by the product-list frame (`47:29851`):
   *             taller photo, category + price on one row, meta + inline
   *             "Mua ngay" action on the last row.
   */
  variant?: 'default' | 'tile'
}

/**
 * Product card rebuilt from the Figma `home` frame (`1:2`) collection grid:
 * white card, hairline border, light media area, then a meta row
 * (category · price), the product name, and a red "Mua ngay" action.
 *
 * All commerce behaviour is unchanged: one Link owns media + title (AC9 #3),
 * wishlist and add-to-cart are sibling buttons outside that link, and the
 * login gate still opens `LoginPromptDialog` for guests.
 */
export const ProductCard = memo(function ProductCard({
  product,
  index = 0,
  hideAddToCart = false,
  variant = 'default',
}: ProductCardProps) {
  const { addItem } = useCart()
  const { isWishlisted, toggleWishlist } = useWishlist()
  const { isAuthenticated } = useAuth()

  const [loginOpen, setLoginOpen] = useState(false)
  /**
   * Every catalogue photo is currently 1:1 (600×600), so a square frame with
   * `object-cover` fills the card edge-to-edge with zero crop and zero side
   * bands. Non-square uploads fall back to `contain` on the same neutral
   * surface so a product's full silhouette is never cut off.
   */
  const [imageFit, setImageFit] = useState<'cover' | 'contain'>('cover')

  const wishlisted = isWishlisted(product._id)
  const discountPercent = calculateDiscountPercent(product.originalPrice, product.salePrice)
  const isOutOfStock = product.stock <= 0

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault()
    if (isOutOfStock) return
    if (!isAuthenticated) {
      setLoginOpen(true)
      return
    }
    addItem(product)
    toastAddedToCart(product.name)
  }

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isAuthenticated) {
      toast.error('Vui lòng đăng nhập để sử dụng tính năng này')
      return
    }
    try {
      await toggleWishlist(product._id)
      toast.success(wishlisted ? 'Đã xóa khỏi yêu thích' : 'Đã thêm vào yêu thích')
    } catch {
      toast.error('Có lỗi xảy ra, vui lòng thử lại')
    }
  }

  const categoryName =
    typeof product.category === 'object' && product.category ? product.category.name : undefined

  const metaLine = [product.material, product.printerType].filter(Boolean).join(' · ')

  const isTile = variant === 'tile'
  const metaText =
    metaLine || (isOutOfStock ? 'Tạm hết hàng' : `Còn ${product.stock.toLocaleString('vi-VN')} sản phẩm`)

  /** Square photos stay `cover`; wide/tall ones keep their full shape. */
  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget
    if (!naturalWidth || !naturalHeight) return
    const ratio = naturalWidth / naturalHeight
    setImageFit(ratio >= 0.85 && ratio <= 1.18 ? 'cover' : 'contain')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.3, delay: (index % 3) * 0.05 }}
      className="h-full"
    >
      <div className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-shadow duration-300 hover:shadow-[0_10px_30px_rgba(17,24,39,0.08)]">
        {/* Media — part of the single PDP link. Square frame, full card width,
            neutral surface: no white side bands and no wasted padding. */}
        <div className="relative">
          <Link
            to={`/san-pham/${product.slug}`}
            className="relative block aspect-square w-full overflow-hidden bg-[#F4F5F7]"
            aria-label={product.name}
            tabIndex={-1}
          >
            {product.images?.[0] ? (
              <img
                src={resolveImageUrl(product.images[0])}
                alt={product.name}
                loading="lazy"
                decoding="async"
                onLoad={handleImageLoad}
                className={cn(
                  'size-full transition-transform duration-500 ease-out group-hover:scale-[1.04]',
                  imageFit === 'cover' ? 'object-cover' : 'object-contain',
                )}
              />
            ) : (
              <span className="flex size-full items-center justify-center text-gray-300">
                <ImageOff className="size-8" />
              </span>
            )}

            {discountPercent > 0 && (
              <span className="absolute top-3 left-3 rounded bg-primary px-2 py-1 text-[12px] leading-none font-bold text-white">
                -{discountPercent}%
              </span>
            )}

            {isOutOfStock && (
              <span className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[1px]">
                <span className="rounded border border-[#E5E7EB] bg-white px-3 py-1 text-xs font-semibold text-gray-700">
                  Hết hàng
                </span>
              </span>
            )}
          </Link>

          {/* Wishlist — kept as a small overlay control (commerce behaviour preserved) */}
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={wishlisted ? 'Xóa khỏi yêu thích' : 'Thêm vào yêu thích'}
            aria-pressed={wishlisted}
            className={cn(
              'absolute top-3 right-3 z-10 inline-flex size-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white/95 text-gray-500 shadow-sm transition-colors hover:border-primary hover:text-primary',
              wishlisted && 'border-primary/40 text-primary',
            )}
          >
            <Heart className={cn('size-4', wishlisted && 'fill-current')} />
          </button>
        </div>

        {/* Info */}
        {isTile ? (
          <div className="flex flex-1 flex-col p-3.5 lg:p-3 xl:p-3.5">
            <span className="line-clamp-1 text-[10px] leading-4 font-semibold tracking-[0.12em] text-[#6B7280] uppercase">
              {categoryName ?? '3D Model'}
            </span>

            <h3 className="mt-1.5 line-clamp-2 min-h-10 text-[14px] leading-5 font-semibold text-[#111827] xl:min-h-[42px]">
              <Link to={`/san-pham/${product.slug}`} className="transition-colors hover:text-primary">
                {product.name}
              </Link>
            </h3>

            <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-[16px] leading-6 font-bold text-primary tabular-nums">
                {formatCurrency(product.salePrice)}
              </span>
              {discountPercent > 0 && (
                <span className="text-[11px] leading-4 text-[#9CA3AF] line-through tabular-nums">
                  {formatCurrency(product.originalPrice)}
                </span>
              )}
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
              <p className="line-clamp-1 min-w-0 text-[11px] leading-4 text-[#6B7280] xl:text-[12px] xl:leading-5">
                {metaText}
              </p>
              {!hideAddToCart && (
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isOutOfStock}
                  className="inline-flex h-8 shrink-0 items-center justify-center rounded-md bg-primary px-3 text-[12px] font-semibold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isOutOfStock ? 'Hết hàng' : 'Mua ngay'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col p-5 lg:p-4">
            <span className="line-clamp-1 text-[12px] leading-4 font-semibold tracking-[0.08em] text-[#6B7280] uppercase lg:text-[11px]">
              {categoryName ?? '3D Model'}
            </span>

            <h3 className="mt-2.5 line-clamp-2 text-[18px] leading-[26px] font-bold text-[#111827] lg:mt-2 lg:text-[17px] lg:leading-[24px]">
              <Link to={`/san-pham/${product.slug}`} className="transition-colors hover:text-primary">
                {product.name}
              </Link>
            </h3>

            <p className="mt-2.5 text-[13px] leading-[19px] text-[#6B7280] lg:mt-2 lg:text-[12px] lg:leading-[18px]">{metaText}</p>

            <div className="mt-2.5 flex h-8 flex-wrap items-baseline gap-3">
              <span className="text-[24px] leading-8 font-bold text-primary tabular-nums lg:text-[21px] lg:leading-7">
                {formatCurrency(product.salePrice)}
              </span>
              {discountPercent > 0 && (
                <span className="text-[14px] leading-5 text-[#9CA3AF] line-through tabular-nums lg:text-[13px]">
                  {formatCurrency(product.originalPrice)}
                </span>
              )}
            </div>

            {!hideAddToCart && (
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isOutOfStock}
                className="mt-2.5 inline-flex h-12 w-full items-center justify-center rounded-lg bg-primary text-[14px] font-semibold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 lg:h-10 lg:text-[13px]"
              >
                {isOutOfStock ? 'Hết hàng' : 'Thêm vào giỏ hàng'}
              </button>
            )}
          </div>
        )}
      </div>

      <Suspense fallback={null}>
        <LoginPromptDialog open={loginOpen} onOpenChange={setLoginOpen} />
      </Suspense>
    </motion.div>
  )
})
