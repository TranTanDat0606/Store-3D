import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, ChevronDown, Eye, ShoppingBag, Star } from 'lucide-react'
import { productApi } from '@/services'
import { useCart } from '@/contexts/CartContext'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib'
import type { Product } from '@/types'

const VIDEO_SRC = '/assets/video/banner-aobing.mp4'
const POSTER_SRC = '/assets/video/banner-aobing-poster.jpg'
const FALLBACK_CTA = '/san-pham'
const FALLBACK_BEST_SELLERS = '/san-pham?sort=best-selling'

/**
 * AO BING — hero điện ảnh ~3s rồi loop cố định (owner directive Plan 3 T1).
 *
 * Truthful Showcase & Direct CTA (owner directive 2026-10-21):
 * - Honest labeling: "Cinematic Video Showcase" (no fake 360° interactive claim).
 * - Interactive CTAs: "Mua ngay" (adds to cart + opens drawer) & "Xem chi tiết" (links to product PDP).
 * - Desktop: displayed as an interactive overlay on the 3D figure frame.
 * - Mobile / Touch: always accessible directly in the hero viewport.
 */
export function AobingHero() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [videoFailed, setVideoFailed] = useState(false)
  const [aobing, setAobing] = useState<Product | null>(null)
  const { addItem, openCart } = useCart()

  /* prefers-reduced-motion — matchMedia chủ động trong component */
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  /* reduced-motion → đứng frame đầu; bình thường → tự phát muted loop */
  useEffect(() => {
    const video = videoRef.current
    if (!video || videoFailed) return
    if (reducedMotion) {
      video.pause()
      video.currentTime = 0
    } else {
      void video.play().catch(() => {
        // trình duyệt chặn autoplay → poster vẫn hiển thị
      })
    }
  }, [reducedMotion, videoFailed])

  /* CTA/spec tag: chỉ dùng sản phẩm AO BING có thật trong DB */
  useEffect(() => {
    let cancelled = false
    productApi
      .list({ search: 'AO BING', limit: 10, status: 'active' })
      .then((result) => {
        if (cancelled) return
        const found = (result.data ?? []).find((p) =>
          p.name.trim().toLowerCase().includes('ao bing'),
        )
        if (found) setAobing(found)
      })
      .catch(() => {
        // API lỗi → giữ fallback /san-pham
      })
    return () => {
      cancelled = true
    }
  }, [])

  /* Quick Buy handler */
  const handleBuyNow = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!aobing) return
    addItem(aobing, 1)
    openCart()
  }

  /* Entrance chỉ chạy 1 lần lúc mount, tổng ≤3s rồi ổn định */
  const enter = (delay: number) =>
    reducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 20 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6, delay, ease: 'easeOut' as const },
        }

  const ctaHref = aobing?.slug ? `/san-pham/${aobing.slug}` : FALLBACK_CTA

  const badgeBase =
    'items-center gap-2 rounded-full border border-primary/40 bg-card px-3 py-1.5 text-xs font-semibold tracking-wide text-primary'

  return (
    <section
      aria-label="Giới thiệu bộ sưu tập AO BING"
      className="relative overflow-hidden border-b border-border/30 bg-background"
    >
      {/* Ambient glows (home-desktop) */}
      <div className="pointer-events-none absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 right-10 h-80 w-80 rounded-full bg-secondary/15 blur-3xl" />

      <div className="relative z-10 mx-auto grid min-h-[410px] max-w-7xl grid-cols-1 items-center gap-8 px-4 py-10 md:min-h-[480px] lg:min-h-0 lg:grid-cols-12 lg:px-8 lg:py-16">
        {/* Cột nội dung trái (lg: 7 cột) — mobile/tablet: phủ lên video nền */}
        <div className="relative z-10 space-y-5 lg:col-span-7 lg:space-y-6">
          {/* Badge — copy verbatim theo từng màn hình */}
          <motion.div {...enter(0)} className="flex">
            <span className={`hidden font-semibold tracking-wide lg:inline-flex ${badgeBase}`}>
              <Star className="size-3.5 fill-primary text-primary" aria-hidden="true" />
              <span>BỘ SƯU TẬP GIỚI HẠN 2025</span>
            </span>
            <span className={`hidden font-semibold tracking-wide md:inline-flex lg:hidden ${badgeBase}`}>
              <Star className="size-3.5 fill-primary text-primary" aria-hidden="true" />
              <span>PHIÊN BẢN GIỚI HẠN 2025 • ĐỘC BẢN</span>
            </span>
            <span className={`inline-flex font-semibold tracking-wide md:hidden ${badgeBase}`}>
              <Star className="size-3 text-primary" aria-hidden="true" />
              <span>Phiên bản giới hạn 2025 • Độc bản</span>
            </span>
          </motion.div>

          {/* Headline — verbatim, giống nhau cả 3 màn hình */}
          <motion.h1
            {...enter(0.1)}
            className="text-2xl leading-snug font-black tracking-tight text-foreground sm:text-3xl md:text-4xl lg:text-5xl lg:leading-[1.15] lg:font-extrabold"
          >
            Mô hình in 3D độc đáo —{' '}
            <span className="text-primary lg:bg-gradient-to-r lg:from-primary lg:via-primary lg:to-[#E5E7EB] lg:bg-clip-text lg:text-transparent">
              trưng bày thế giới của bạn
            </span>
          </motion.h1>

          {/* Subtitle — verbatim theo breakpoint */}
          <motion.div {...enter(0.2)}>
            <p className="max-w-xl text-xs leading-relaxed text-muted-foreground md:hidden">
              Chế tác Resin 8K Ultra &amp; FDM siêu sắc nét, hoàn thiện thủ công tinh xảo từng vân
              vảy huyền thoại.
            </p>
            <p className="hidden max-w-2xl text-sm leading-relaxed text-muted-foreground md:block lg:hidden">
              Chế tác Resin 8K Ultra &amp; FDM công nghệ cao, hoàn thiện thủ công tinh xảo từng vảy
              rồng huyền thoại cho không gian sưu tầm của bạn.
            </p>
            <p className="hidden max-w-xl text-base leading-relaxed text-muted-foreground lg:block lg:text-lg">
              Khám phá hàng ngàn mô hình in resin và FDM độ phân giải siêu cao 8K, hoàn thiện thủ
              công tinh xảo từng chi tiết cho không gian của bạn.
            </p>
          </motion.div>

          {/* CTA — "Khám phá ngay" & "Sản phẩm bán chạy" */}
          <motion.div {...enter(0.3)} className="flex flex-wrap items-center gap-3 pt-2 sm:gap-4">
            <Link
              to={ctaHref}
              className="group inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 active:scale-95 sm:flex-none sm:text-base lg:py-3.5"
            >
              <span>Khám phá ngay</span>
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
            <Link
              to={FALLBACK_BEST_SELLERS}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card/50 px-4 py-3 text-sm font-medium text-foreground transition-all hover:border-primary/60 hover:text-primary active:scale-95 sm:px-5 md:px-6 lg:border-primary/60 lg:bg-secondary/50 lg:py-3.5 lg:text-base lg:font-semibold"
            >
              <span className="md:hidden">Bán chạy</span>
              <span className="hidden md:inline">Sản phẩm bán chạy</span>
              <ArrowRight className="hidden size-4 md:block" aria-hidden="true" />
            </Link>
          </motion.div>

          {/* Mobile Touch CTA Card — Always accessible on touch/mobile devices */}
          {aobing && (
            <motion.div {...enter(0.35)} className="pt-2 lg:hidden">
              <div className="flex flex-col gap-2.5 rounded-xl border border-border/70 bg-card/85 p-3.5 shadow-xl backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-primary animate-pulse" />
                    <span className="text-xs font-bold text-foreground line-clamp-1">{aobing.name}</span>
                  </div>
                  <div className="flex items-baseline gap-1 shrink-0">
                    <span className="text-xs font-bold text-primary">{formatCurrency(aobing.salePrice)}</span>
                    {aobing.originalPrice > aobing.salePrice && (
                      <span className="text-[10px] text-muted-foreground line-through">
                        {formatCurrency(aobing.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    size="sm"
                    onClick={handleBuyNow}
                    className="min-h-10 text-xs font-bold gap-1.5 shadow-md shadow-primary/20"
                  >
                    <ShoppingBag className="size-3.5" />
                    Mua ngay
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="min-h-10 text-xs font-semibold gap-1.5 border-border hover:border-primary/50"
                  >
                    <Link to={ctaHref}>
                      <Eye className="size-3.5" />
                      Xem chi tiết
                    </Link>
                  </Button>
                </div>
              </div>
            </motion.div>
          )}

          {/* Gợi ý khám phá thêm — chỉ mobile theo home-mobile */}
          <div className="flex items-center justify-center gap-1 pt-2 text-[11px] text-muted-foreground lg:hidden">
            <span>Cuộn khám phá tủ trưng bày</span>
            <ChevronDown className="size-4 animate-bounce" aria-hidden="true" />
          </div>
        </div>

        {/* Video AO BING — mobile/tablet: nền banner toàn khung; lg+: khung figure 4/5 */}
        <motion.div
          {...(reducedMotion
            ? {}
            : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.9, ease: 'easeOut' as const } })}
          className="absolute inset-0 z-0 lg:static lg:col-span-5"
        >
          <div className="group relative h-full w-full overflow-hidden lg:aspect-[4/5] lg:rounded-2xl lg:border lg:border-border/60 lg:shadow-2xl">
            {videoFailed ? (
              <img
                src={POSTER_SRC}
                alt="Mô hình in 3D AO BING"
                className="absolute inset-0 size-full object-cover"
                fetchPriority="high"
              />
            ) : (
              <video
                ref={videoRef}
                className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                src={VIDEO_SRC}
                poster={POSTER_SRC}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                disablePictureInPicture
                aria-hidden="true"
                onError={() => setVideoFailed(true)}
              />
            )}

            {/* Gradient legibility (mobile/tablet) + vignette (lg theo home-desktop) */}
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent lg:from-background lg:via-transparent lg:to-background/30" />
            <div className="absolute inset-0 hidden bg-gradient-to-r from-background/80 via-transparent to-background/40 lg:block" />

            {/* MÔ HÌNH ĐỘC QUYỀN tag */}
            <div className="absolute top-4 left-4 z-20 hidden items-center gap-2 rounded-full border border-primary/40 bg-background/90 px-3 py-1 text-[11px] text-foreground shadow-lg backdrop-blur-md lg:flex">
              <span className="size-2 rounded-full bg-primary animate-pulse" />
              <span className="font-bold tracking-wider uppercase text-[10px] text-primary">
                Mô hình độc quyền
              </span>
            </div>

            {/* Subtle bottom gradient overlay appearing on hover */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden h-48 bg-gradient-to-t from-background/95 via-background/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 lg:block" />

            {/* Desktop Spec & Interactive CTA Card (smooth hover fade-in & slide-up) */}
            {aobing && (
              <div className="absolute inset-x-4 bottom-4 z-20 hidden flex-col gap-2.5 rounded-xl border border-primary/50 bg-card/95 p-4 shadow-2xl backdrop-blur-md transition-all duration-300 ease-out opacity-0 translate-y-3 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto lg:flex">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="size-2 rounded-full bg-primary shrink-0 animate-pulse" />
                    <span className="text-xs font-bold text-foreground line-clamp-1">{aobing.name}</span>
                  </div>
                  <div className="flex items-baseline gap-1.5 shrink-0">
                    <span className="text-sm font-extrabold text-primary">{formatCurrency(aobing.salePrice)}</span>
                    {aobing.originalPrice > aobing.salePrice && (
                      <span className="text-[10px] text-muted-foreground line-through">
                        {formatCurrency(aobing.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                  <span className="rounded bg-secondary/80 px-2 py-0.5 text-[10px] font-medium text-foreground border border-border/50">
                    {aobing.material}
                  </span>
                  {aobing.size && (
                    <span className="rounded bg-secondary/80 px-2 py-0.5 text-[10px] font-medium text-foreground border border-border/50">
                      {aobing.size}
                    </span>
                  )}
                  <span className="text-[10px] text-emerald-400 font-medium ml-auto">
                    {aobing.stock > 0 ? `Còn hàng (${aobing.stock})` : 'Hết hàng'}
                  </span>
                </div>

                {/* Desktop Action Buttons: Mua ngay & Xem chi tiết */}
                <div className="grid grid-cols-2 gap-2.5 pt-1.5 border-t border-border/60">
                  <Button
                    size="sm"
                    onClick={handleBuyNow}
                    disabled={aobing.stock <= 0}
                    className="min-h-10 text-xs font-bold gap-1.5 shadow-md shadow-primary/30 bg-primary hover:bg-primary/90 text-white"
                  >
                    <ShoppingBag className="size-3.5" />
                    Mua ngay
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="min-h-10 text-xs font-semibold gap-1.5 border-border hover:border-primary/60 hover:text-primary bg-secondary/50"
                  >
                    <Link to={ctaHref}>
                      <Eye className="size-3.5" />
                      Xem chi tiết
                    </Link>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  )
}
