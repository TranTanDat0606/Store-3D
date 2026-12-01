import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib'

export interface LegalSection {
  id: string
  title: string
  paragraphs: string[]
}

export interface LegalNextLink {
  label: string
  to: string
  accent?: boolean
}

interface LegalPageProps {
  title: string
  subtitle: string
  notice: string
  sections: LegalSection[]
  helpPrompt: string
  nextLinks: LegalNextLink[]
}

/**
 * Shared layout for the Figma legal documents (`privacy` 47:31585,
 * `terms` 47:31679): breadcrumb, title, subtitle, notice panel, a sticky
 * numbered table of contents and the document body.
 *
 * Layout and type scale follow the references; only the copy is adapted to
 * 3D RUBY (the frames ship placeholder retail text).
 */
export function LegalPage({
  title,
  subtitle,
  notice,
  sections,
  helpPrompt,
  nextLinks,
}: LegalPageProps) {
  const [activeId, setActiveId] = useState(sections[0]?.id ?? '')

  useEffect(() => {
    const elements = sections
      .map((section) => document.getElementById(section.id))
      .filter((el): el is HTMLElement => Boolean(el))

    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActiveId(visible[0].target.id)
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0 },
    )

    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [sections])

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <nav aria-label="Breadcrumb" className="text-[13px] leading-5 text-[#6B7280]">
        <Link to="/" className="transition-colors hover:text-primary">
          Trang chủ
        </Link>
        <span className="mx-2 text-[#D1D5DB]" aria-hidden="true">
          /
        </span>
        <span aria-current="page" className="text-[#111827]">
          {title}
        </span>
      </nav>

      <h1 className="mt-3 text-[28px] leading-9 font-bold text-[#111827] sm:text-[34px] sm:leading-[42px]">
        {title}
      </h1>
      <p className="mt-2 text-[14px] leading-6 text-[#6B7280]">{subtitle}</p>

      <div className="mt-6 rounded-lg bg-[#F9FAFB] px-5 py-4 text-[12px] leading-5 text-[#6B7280] lg:px-6 lg:py-5">
        {notice}
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-14">
        {/* Table of contents */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <h2 className="text-[13px] leading-5 font-bold text-[#111827]">Nội dung chính</h2>
          <ol className="mt-4 space-y-3 border-b border-[#E5E7EB] pb-5 text-[13px] leading-5">
            {sections.map((section, index) => {
              const active = section.id === activeId
              return (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    aria-current={active ? 'true' : undefined}
                    className={cn(
                      'block transition-colors',
                      active
                        ? 'text-primary font-semibold'
                        : 'text-[#6B7280] hover:text-[#111827]',
                    )}
                  >
                    {index + 1}. {section.title}
                  </a>
                </li>
              )
            })}
          </ol>

          <p className="mt-5 text-[12px] leading-5 text-[#6B7280]">{helpPrompt}</p>
          <Link
            to="/lien-he"
            className="mt-3 inline-flex h-9 items-center rounded-lg border border-[#E5E7EB] bg-white px-4 text-[12px] font-semibold text-[#111827] transition-colors hover:border-primary hover:text-primary"
          >
            Trợ giúp &amp; Liên hệ
          </Link>
        </aside>

        {/* Document body */}
        <div className="min-w-0 max-w-[900px]">
          <div className="space-y-9">
            {sections.map((section, index) => (
              <section key={section.id} id={section.id} className="scroll-mt-24">
                <h2 className="text-[18px] leading-7 font-bold text-[#111827]">
                  {index + 1}. {section.title}
                </h2>
                <div className="mt-3 space-y-4">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph} className="text-[14px] leading-6 text-[#4B5563]">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#E5E7EB] pt-6 sm:flex-row sm:items-center">
            {nextLinks.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                className={cn(
                  'inline-flex items-center gap-1.5 text-[12px] font-semibold transition-colors',
                  link.accent
                    ? 'text-primary hover:text-primary/80'
                    : 'text-[#6B7280] hover:text-[#111827]',
                )}
              >
                {link.label}
                <ArrowRight className="size-3.5" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
