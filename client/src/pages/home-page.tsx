import { useEffect, useState } from 'react'
import { categoryApi, newsApi } from '@/services'
import { HeroSection } from '@/components/home/hero-section'
import { BestSellersSection } from '@/components/home/best-sellers-section'
import { CategoriesSection } from '@/components/home/categories-section'
import { ProductsSection } from '@/components/home/products-section'
import { NewsSection } from '@/components/home/news-section'
import { ContactSection } from '@/components/home/contact-section'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Category, News } from '@/types'

/**
 * Home page — section order requested for this redesign:
 * 1. Banner (HeroSection)
 * 2. Hot Sale (best-selling products)
 * 3. Khám phá theo chủ đề (categories)
 * 4. Sản phẩm (real product shelf)
 * 5. Tin tức (latest published news)
 * 6. Liên hệ (CTA to `/lien-he`)
 * 7. Footer (rendered by the shared layout)
 *
 * The previous "Xây dựng thiên hà" intro (`HomeIntro`) is no longer rendered.
 */
export default function HomePage() {
  useDocumentTitle('Mô hình in 3D')
  const [categories, setCategories] = useState<Category[]>([])
  const [news, setNews] = useState<News[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    void Promise.all([categoryApi.all(), newsApi.list({ limit: 5 })])
      .then(([cats, newsResult]) => {
        if (cancelled) return
        setCategories(Array.isArray(cats) ? cats : [])
        setNews(Array.isArray(newsResult?.data) ? newsResult.data : [])
      })
      .catch(() => {
        // Each section hides itself when its data is unavailable — no crash.
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div>
      <HeroSection />
      <div className="pt-12 lg:pt-14">
        <BestSellersSection categories={categories} />
      </div>
      <CategoriesSection categories={categories} />
      <ProductsSection />
      {!loading && <NewsSection articles={news} />}
      <ContactSection />
    </div>
  )
}
