import { Link } from 'react-router-dom'
import { Heart, Layers, Minus, Plus, ShieldCheck } from 'lucide-react'
import { StarRating } from '@/components/common/star-rating'
import { Button } from '@/components/ui/button'
import { cn, formatCurrency, calculateDiscountPercent } from '@/lib'
import type { Product } from '@/types'
import type { PurchasePanelState } from './use-purchase-panel'

/*
 * Plan 3 T6 — data-honesty audit (pdp/mobile-pdp screens vs Product model).
 * Các dòng/screen rows KHÔNG có trường API backing → BỎ, không bịa giá trị:
 * - "Đã bán 85 chiếc" / "342 đã bán" — model Product KHÔNG có trường `sold`.
 * - Promo khan hiếm "Giá ưu đãi giới hạn cho 20 đơn hàng đặt in đầu tiên..." — copy bịa.
 * - Chip "Độ hoàn thiện: Son bóng thủ công" — không có trường hoàn thiện/sơn.
 * - Spec "Trọng lượng tượng", "Thời gian in & xử lý tia UV", "Quy trình sơn
 *   hoàn thiện", "Nơi sản xuất (Xưởng chế tác ...)" — không có field tương ứng.
 * - USP chính sách "Giao toàn quốc/Miễn phí từ 500k", "Bảo hành chi tiết sắc
 *   nét", "COD & VietQR 0₫" + hotline "1900 1234 (8:30–21:00)" — không có
 *   settings/API nào chứa chính sách vận chuyển/bảo hành/hotline (owner mandate).
 * - "Sẵn sàng xuất xưởng trong 24h" — không có dữ liệu ETA.
 * - Mobile screen: chọn biến thể "Vật liệu in"/"Lớp phủ bề mặt" — API không có
 *   variant data → không render.
 * Rows CHỈ dùng field thật: salePrice/originalPrice (Tiết kiệm = hiệu số),
 * stock, rating, reviewCount, material, printerType, size, category.
 */
interface PurchasePanelProps {
  product: Product
  purchaseState: PurchasePanelState
  /** 'mobile' = khối thông tin dưới gallery trên mobile (không CTA — sticky bar sở hữu actions). */
  variant?: 'desktop' | 'mobile'
}

export function PurchasePanel({ product, purchaseState, variant = 'desktop' }: PurchasePanelProps) {
  const {
    quantity,
    displayPrice,
    isOutOfStock,
    wishlisted,
    setQuantity,
    handleAddToCart,
    handleBuyNow,
    handleWishlist,
  } = purchaseState

  const isMobile = variant === 'mobile'
  const category = typeof product.category === 'object' ? product.category : null
  const discountPercent = calculateDiscountPercent(product.originalPrice ?? 0, product.salePrice ?? 0)

  // Single meta line (frame `26:565` shows one icon + text): real API fields only.
  const specLine = [product.material, product.printerType, product.size].filter(Boolean).join(' · ')

  return (
    <div className={cn('flex flex-col', !isMobile && 'lg:sticky lg:top-24 lg:self-start')}>
      {/* Category kicker */}
      <div className="text-[12px] leading-4 font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
        {category ? (
          <Link to={`/san-pham?categorySlug=${category.slug}`} className="transition-colors hover:text-primary">
            {category.name}
          </Link>
        ) : (
          'Sản phẩm'
        )}
      </div>

      {/* Title — exactly one h1 per viewport (panels are breakpoint-exclusive). */}
      <h1
        className={cn(
          'mt-3 font-bold text-[#111827]',
          isMobile ? 'text-[24px] leading-8' : 'text-[27px] leading-[34px]',
        )}
      >
        {product.name}
      </h1>

      {/* Real rating / review / stock line */}
      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] leading-5 text-[#6B7280]">
        <StarRating rating={product.rating} />
        <span className="font-semibold text-[#111827]">
          {product.rating > 0 ? product.rating.toFixed(1) : 'Mới'}
        </span>
        <span className="text-[#D1D5DB]">·</span>
        <span>{product.reviewCount > 0 ? `${product.reviewCount} đánh giá` : 'Chưa có đánh giá'}</span>
        <span className="text-[#D1D5DB]">·</span>
        <span className={isOutOfStock ? 'font-medium text-destructive' : 'text-emerald-600'}>
          {isOutOfStock ? 'Hết hàng' : `Còn ${product.stock} sản phẩm`}
        </span>
      </div>

      {/* Material · technology · size (real fields only) */}
      {specLine && (
        <p className="mt-3 flex items-center gap-2 text-[13px] leading-5 text-[#4B5563]">
          <Layers className="size-4 shrink-0 text-[#9CA3AF]" />
          {specLine}
        </p>
      )}

      {product.description && (
        <p className="mt-4 line-clamp-4 text-[14px] leading-6 text-[#4B5563] lg:text-[13px] lg:leading-[22px]">{product.description}</p>
      )}

      {/* Price */}
      <div className="mt-5 flex flex-wrap items-baseline gap-3">
        <span
          className={cn(
            'font-bold text-[#111827] tabular-nums',
            isMobile ? 'text-[24px] leading-8' : 'text-[25px] leading-8',
          )}
        >
          {formatCurrency(displayPrice)}
        </span>
        {product.originalPrice > product.salePrice && (
          <span className="text-[15px] leading-6 text-[#9CA3AF] line-through tabular-nums">
            {formatCurrency(product.originalPrice)}
          </span>
        )}
        {discountPercent > 0 && (
          <span className="rounded bg-primary/10 px-2 py-0.5 text-[12px] leading-4 font-bold text-primary">
            -{discountPercent}%
          </span>
        )}
      </div>

      {/* Quantity stepper + wishlist */}
      <div className={cn('flex items-center justify-between gap-3', isMobile ? 'mt-5' : 'mt-6')}>
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-semibold text-[#111827]">Số lượng</span>
          <div className="flex h-11 items-center rounded-lg border border-[#E5E7EB] bg-white">
            <Button
              variant="ghost"
              size="icon"
              className="text-[#4B5563] hover:text-primary size-10 min-h-10 min-w-10"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              aria-label="Giảm số lượng"
            >
              <Minus className="size-4" />
            </Button>
            <span className="w-9 text-center text-[14px] font-semibold text-[#111827]">{quantity}</span>
            <Button
              variant="ghost"
              size="icon"
              className="text-[#4B5563] hover:text-primary size-10 min-h-10 min-w-10"
              onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
              disabled={quantity >= product.stock}
              aria-label="Tăng số lượng"
            >
              <Plus className="size-4" />
            </Button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wishlisted ? 'Xóa khỏi yêu thích' : 'Thêm vào yêu thích'}
          aria-pressed={wishlisted}
          className={cn(
            'inline-flex size-11 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#4B5563] transition-colors hover:border-primary hover:text-primary',
            wishlisted && 'border-primary/40 text-primary',
          )}
        >
          <Heart className={cn('size-[18px]', wishlisted && 'fill-current')} />
        </button>
      </div>

      {/* Desktop CTAs — frame order: red "Mua ngay", outline "Thêm vào giỏ".
          Handlers unchanged (buy-now = existing express checkout flow). */}
      {!isMobile && (
        <div className="mt-6 space-y-3">
          <Button
            size="lg"
            className="h-12 w-full rounded-lg text-[15px] font-semibold lg:h-11 lg:text-[14px]"
            onClick={handleBuyNow}
            disabled={isOutOfStock}
          >
            {isOutOfStock ? 'Hết hàng' : 'Mua ngay'}
          </Button>

          <Button
            size="lg"
            variant="outline"
            className="h-12 w-full rounded-lg border-[#E5E7EB] text-[15px] font-semibold lg:h-11 lg:text-[14px]"
            onClick={handleAddToCart}
            disabled={isOutOfStock}
          >
            Thêm vào giỏ
          </Button>
        </div>
      )}

      {/* Generic trust line (pre-existing copy; policy-specific USP rows with
          fabricated shipping/warranty/hotline detail were omitted — audit log) */}
      {!isMobile && (
        <div className="mt-6 flex items-center gap-3 border-t border-[#E5E7EB] pt-5 text-[13px] leading-5">
          <ShieldCheck className="text-primary size-4 shrink-0" />
          <span className="text-[#6B7280]">Thanh toán an toàn, bảo mật</span>
        </div>
      )}
    </div>
  )
}
