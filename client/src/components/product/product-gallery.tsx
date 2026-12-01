import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Badge } from '@/components/ui/badge'
import { resolveImageUrl, cn, calculateDiscountPercent } from '@/lib'
import { ProductLightbox } from './product-lightbox'
import type { Product } from '@/types'

interface ProductGalleryProps {
  product: Product
}

/**
 * Desktop gallery rebuilt from the Figma PDP frame (`26:565`): a 3:2 stage on
 * a light surface, then a row of captioned thumbnails underneath. Lightbox and
 * image-selection behaviour are unchanged.
 */
export function ProductGallery({ product }: ProductGalleryProps) {
  const [activeImage, setActiveImage] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  const images = [...new Set(product.images)].filter(Boolean)
  const discountPercent = calculateDiscountPercent(product.originalPrice ?? 0, product.salePrice ?? 0)

  return (
    <>
      <div className="flex flex-col gap-4">
        {/* Main image */}
        <div
          className="relative aspect-[3/2] cursor-zoom-in overflow-hidden rounded-xl border border-[#E5E7EB] bg-white"
          onClick={() => setLightboxOpen(true)}
          role="button"
          aria-label="Phóng to ảnh sản phẩm"
        >
          <img
            src={resolveImageUrl(images[activeImage])}
            alt={product.name}
            decoding="async"
            className="size-full object-contain"
            draggable={false}
          />
          {discountPercent > 0 && (
            <Badge className="absolute top-4 left-4 z-10 bg-primary text-[12px] font-bold text-white">
              -{discountPercent}%
            </Badge>
          )}
        </div>

        {/* Thumbnails + captions */}
        {images.length > 1 && (
          <div className="flex flex-wrap gap-3">
            {images.map((img, i) => (
              <div key={i} className="w-[104px]">
                <button
                  onClick={() => setActiveImage(i)}
                  className={cn(
                    'block h-[74px] w-full overflow-hidden rounded-lg border-2 bg-white transition-colors',
                    activeImage === i
                      ? 'border-primary'
                      : 'border-[#E5E7EB] opacity-80 hover:border-[#D1D5DB] hover:opacity-100',
                  )}
                  aria-label={`Xem ảnh ${i + 1}`}
                  aria-current={activeImage === i ? 'true' : undefined}
                >
                  <img
                    src={resolveImageUrl(img)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover"
                  />
                </button>
                <span
                  className={cn(
                    'mt-1.5 block text-center text-[11px] leading-4',
                    activeImage === i ? 'font-semibold text-[#111827]' : 'text-[#6B7280]',
                  )}
                >
                  Ảnh {i + 1}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {lightboxOpen && (
          <ProductLightbox
            images={images}
            activeIndex={activeImage}
            onClose={() => setLightboxOpen(false)}
            onNavigate={setActiveImage}
          />
        )}
      </AnimatePresence>
    </>
  )
}
