import { Link } from 'react-router-dom'
import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { usePublicSettings } from '@/hooks/usePublicSettings'

/**
 * Footer rebuilt from the Figma frames (home `1:2`, privacy `47:31585`,
 * terms `47:31679`): dark #111827 band, brand block + description on the left,
 * "Cửa hàng" / "Hỗ trợ" link columns on the right, then a divider and a bottom
 * bar with the copyright + policy links.
 *
 * Behaviour preserved from the previous shell: every contact row (address,
 * hotline, support hours, email) renders only when its key exists non-empty in
 * `GET /api/settings/public` (owner mandate: hide-on-absent, zero hardcoded
 * contact values). Social links keep the same settings gate.
 */

const hasText = (value?: string): value is string =>
  typeof value === 'string' && value.trim().length > 0

const SOCIALS = [
  { key: 'facebook', label: 'Facebook', short: 'FB' },
  { key: 'zalo', label: 'Zalo', short: 'ZL' },
  { key: 'instagram', label: 'Instagram', short: 'IG' },
] as const

const SHOP_LINKS = [
  { label: 'Bộ mới', to: '/san-pham?sort=newest' },
  { label: 'Chủ đề', to: '/san-pham' },
  { label: 'Phiên bản giới hạn', to: '/san-pham?featured=true' },
] as const

const SUPPORT_LINKS = [
  { label: 'Trợ giúp', to: '/lien-he' },
  { label: 'Theo dõi đơn hàng', to: '/tai-khoan/don-hang' },
  { label: 'Liên hệ', to: '/lien-he' },
] as const

function FooterHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[13px] font-bold text-white">{children}</h2>
}

function FooterLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <li>
      <Link
        to={to}
        className="text-[12px] text-gray-300 transition-colors duration-150 hover:text-white"
      >
        {children}
      </Link>
    </li>
  )
}

export function Footer() {
  const { settings } = usePublicSettings()

  const address = hasText(settings.address) ? settings.address.trim() : undefined
  const hotline = hasText(settings.hotline) ? settings.hotline.trim() : undefined
  const supportHours = hasText(settings.supportHours) ? settings.supportHours.trim() : undefined
  const email = hasText(settings.email) ? settings.email.trim() : undefined
  const socialLinks = SOCIALS.filter((s) => hasText(settings.socialLinks?.[s.key])).map((s) => ({
    ...s,
    href: settings.socialLinks![s.key]!.trim(),
  }))

  const hasContact = Boolean(address || hotline || supportHours || email)

  return (
    <footer className="bg-[#111827] text-gray-300">
      <div className="mx-auto max-w-[1360px] px-6 pt-12 pb-8 lg:px-10 lg:pt-12">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1fr_auto] lg:gap-24">
          {/* Brand block */}
          <div className="max-w-sm space-y-4">
            <Link to="/" className="inline-flex items-center gap-1.5" aria-label="3D RUBY — Trang chủ">
              <span className="text-lg font-extrabold tracking-tight text-white">3D</span>
              <Logo variant="mark" alt="" className="h-5" />
            </Link>
            <p className="text-[12px] leading-relaxed text-gray-400">
              Đam mê kiến tạo mô hình cơ khí, Gundam, Transformer và tác phẩm in 3D công nghệ cao
              tại Việt Nam. Tiên phong chế tác Resin 8K và FDM công nghiệp sắc nét đến từng chi tiết
              vi mô.
            </p>

            {hasContact && (
              <ul className="space-y-2 text-[12px] text-gray-400">
                {address && (
                  <li className="flex items-start gap-2">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{address}</span>
                  </li>
                )}
                {hotline && (
                  <li className="flex items-center gap-2">
                    <Phone className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <a href={`tel:${hotline}`} className="font-semibold text-gray-200 hover:text-white">
                      {hotline}
                    </a>
                  </li>
                )}
                {supportHours && (
                  <li className="flex items-center gap-2">
                    <Clock className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{supportHours}</span>
                  </li>
                )}
                {email && (
                  <li className="flex items-center gap-2">
                    <Mail className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <a href={`mailto:${email}`} className="font-semibold text-gray-200 hover:text-white">
                      {email}
                    </a>
                  </li>
                )}
              </ul>
            )}

            {socialLinks.length > 0 && (
              <div className="flex items-center gap-2 pt-1">
                {socialLinks.map((social) => (
                  <a
                    key={social.key}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={social.label}
                    aria-label={social.label}
                    className="inline-flex size-8 items-center justify-center rounded-md border border-white/15 text-[10px] font-bold text-gray-300 transition-colors hover:border-primary hover:text-white"
                  >
                    {social.short}
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-10 sm:gap-20 lg:gap-24">
            <nav aria-labelledby="footer-shop">
              <FooterHeading>
                <span id="footer-shop">Cửa hàng</span>
              </FooterHeading>
              <ul className="mt-4 space-y-3">
                {SHOP_LINKS.map((link) => (
                  <FooterLink key={link.label} to={link.to}>
                    {link.label}
                  </FooterLink>
                ))}
              </ul>
            </nav>
            <nav aria-labelledby="footer-support">
              <FooterHeading>
                <span id="footer-support">Hỗ trợ</span>
              </FooterHeading>
              <ul className="mt-4 space-y-3">
                {SUPPORT_LINKS.map((link) => (
                  <FooterLink key={link.label} to={link.to}>
                    {link.label}
                  </FooterLink>
                ))}
              </ul>
            </nav>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-5 text-[11px] text-gray-500 md:flex-row lg:mt-8 lg:pt-4">
          <p className="text-center md:text-left">
            © {new Date().getFullYear()} 3D RUBY. Tất cả các quyền được bảo lưu.
          </p>
          <div className="flex items-center gap-6">
            <Link to="/chinh-sach-rieng-tu" className="transition-colors hover:text-white">
              Chính sách riêng tư
            </Link>
            <Link to="/dieu-khoan-dich-vu" className="transition-colors hover:text-white">
              Điều khoản dịch vụ
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
