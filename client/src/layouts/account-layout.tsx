import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Headset,
  Heart,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Ticket,
  User,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useWishlist } from '@/contexts/WishlistContext'
import { usePublicSettings } from '@/hooks/usePublicSettings'
import { orderApi, rewardApi } from '@/services'
import { cn, resolveImageUrl } from '@/lib'

/**
 * Shared account shell — rebuilt from the Figma account frames
 * (`47:30210` "Thông tin tài khoản & Địa chỉ", `36:14252` orders, `47:29981`
 * wishlist): inline breadcrumb, page title + subtitle above a 260px sidebar
 * column and the routed content column.
 *
 * The Figma account screens merge profile + password + address book into one
 * page; the app keeps its existing route split (`ho-so` / `mat-khau`), so the
 * sidebar keeps both entries.
 *
 * Nav badges = REAL counts only: orders total (`GET /orders/mine`
 * pagination.total), available coupons (`GET /rewards/my-coupons`, same
 * available rule as coupons-page), wishlist length (WishlistContext). Badge
 * hidden when 0 / on fetch failure.
 *
 * §5 settings-driven: the support box renders only when `settings.hotline` is
 * present; hours row only when `settings.supportHours` is present.
 *
 * Omitted from design (no API source — logged): loyalty points box ("Điểm
 * tích lũy"), member ID line ("ID: ST3D-88291"), address-book card.
 */

const navItems = [
  { to: '/tai-khoan', label: 'Tổng quan tài khoản', icon: LayoutDashboard, end: true },
  { to: '/tai-khoan/don-hang', label: 'Đơn hàng của tôi', icon: Package, badge: 'orders' as const },
  { to: '/tai-khoan/ma-giam-gia', label: 'Mã giảm giá & Ưu đãi', icon: Ticket, badge: 'coupons' as const },
  { to: '/tai-khoan/yeu-thich', label: 'Sản phẩm yêu thích', icon: Heart, badge: 'wishlist' as const },
  { to: '/tai-khoan/ho-so', label: 'Hồ sơ cá nhân', icon: User },
  { to: '/tai-khoan/mat-khau', label: 'Đổi mật khẩu & Bảo mật', icon: Lock },
]

// Longest prefix first so `/tai-khoan/don-hang/:id` resolves to the list entry.
const routeMeta: Array<[string, { breadcrumb: string; title: string; subtitle: string }]> = [
  [
    '/tai-khoan/don-hang',
    {
      breadcrumb: 'Đơn hàng của tôi',
      title: 'Đơn hàng của tôi',
      subtitle: 'Theo dõi trạng thái và lịch sử đơn hàng của bạn.',
    },
  ],
  [
    '/tai-khoan/yeu-thich',
    {
      breadcrumb: 'Sản phẩm yêu thích',
      title: 'Sản phẩm yêu thích',
      subtitle: 'Bộ sưu tập mô hình bạn đã lưu để xem lại sau.',
    },
  ],
  [
    '/tai-khoan/ma-giam-gia',
    {
      breadcrumb: 'Mã giảm giá & Ưu đãi',
      title: 'Mã giảm giá của tôi',
      subtitle: 'Quản lý và áp dụng mã ưu đãi cho các đơn hàng của bạn.',
    },
  ],
  [
    '/tai-khoan/ho-so',
    {
      breadcrumb: 'Hồ sơ cá nhân',
      title: 'Thông tin tài khoản & Địa chỉ',
      subtitle: 'Cập nhật hồ sơ, bảo vệ tài khoản và quản lý địa chỉ nhận hàng.',
    },
  ],
  [
    '/tai-khoan/mat-khau',
    {
      breadcrumb: 'Đổi mật khẩu & Bảo mật',
      title: 'Đổi mật khẩu & Bảo mật',
      subtitle: 'Cập nhật mật khẩu để bảo vệ tài khoản của bạn.',
    },
  ],
  [
    '/tai-khoan',
    {
      breadcrumb: 'Tổng quan tài khoản',
      title: 'Tổng quan tài khoản',
      subtitle: 'Theo dõi đơn hàng, ưu đãi và hoạt động tài khoản của bạn.',
    },
  ],
]

function currentRoute(pathname: string) {
  const hit = routeMeta.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  return (
    hit?.[1] ?? {
      breadcrumb: 'Tài khoản của tôi',
      title: 'Tài khoản của tôi',
      subtitle: 'Quản lý thông tin và hoạt động tài khoản của bạn.',
    }
  )
}

export function AccountLayout() {
  const { user, logout } = useAuth()
  const { products: wishlist } = useWishlist()
  const { settings } = usePublicSettings()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [ordersCount, setOrdersCount] = useState<number | null>(null)
  const [couponsCount, setCouponsCount] = useState<number | null>(null)

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/')
    } catch {
      // The context already surfaced the failure; stay on the current page.
    }
  }

  useEffect(() => {
    let cancelled = false
    orderApi
      .mine({ limit: 1 })
      .then((r) => {
        if (!cancelled) setOrdersCount(r.pagination.total)
      })
      .catch(() => {})
    rewardApi
      .myCoupons()
      .then((list) => {
        if (cancelled) return
        const available = list.filter(
          (c) => !c.usedAt && new Date(c.expiresAt).getTime() > Date.now()
        )
        setCouponsCount(available.length)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const badges: Record<'orders' | 'coupons' | 'wishlist', number | null> = {
    orders: ordersCount,
    coupons: couponsCount,
    wishlist: wishlist.length,
  }

  const initial = user?.fullname?.trim().charAt(0)?.toUpperCase() ?? '?'
  const meta = currentRoute(pathname)

  return (
    <div className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      {/* Breadcrumb — inline per the Figma account frames (no grey band) */}
      <nav
        aria-label="Đường dẫn trang"
        className="flex flex-wrap items-center gap-2 text-[13px] leading-5"
      >
        <Link to="/" className="text-[#6B7280] transition-colors hover:text-primary">
          Trang chủ
        </Link>
        <span className="text-[#D1D5DB]">/</span>
        <Link to="/tai-khoan" className="text-[#6B7280] transition-colors hover:text-primary">
          Tài khoản
        </Link>
        <span className="text-[#D1D5DB]">/</span>
        <span className="text-[#111827]">{meta.breadcrumb}</span>
      </nav>

      {/* Page title (Figma: spans above both columns) */}
      <div className="mt-3">
        <h1 className="text-[28px] leading-9 font-bold text-[#111827] sm:text-[34px] sm:leading-[42px]">
          {meta.title}
        </h1>
        <p className="mt-2 text-[14px] leading-6 text-[#6B7280]">{meta.subtitle}</p>
      </div>

      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* ---------- LEFT SIDEBAR ---------- */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-24">
          {/* Identity (real user data only) */}
          <div className="flex items-center gap-3 px-1">
            <div className="bg-primary/10 text-primary relative size-12 shrink-0 overflow-hidden rounded-full">
              {user?.avatar ? (
                <img
                  src={resolveImageUrl(user.avatar)}
                  alt=""
                  className="size-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="flex size-full items-center justify-center text-[15px] font-bold">
                  {initial}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[14px] leading-5 font-bold text-[#111827]">
                {user?.fullname}
              </p>
              <p className="text-[12px] leading-4 text-[#6B7280]">Tài khoản của bạn</p>
            </div>
          </div>

          {/* Navigation — active row = light red fill + red text (Figma) */}
          <nav
            aria-label="Điều hướng tài khoản"
            className="rounded-xl border border-[#E5E7EB] bg-white p-2.5"
          >
            <div className="flex flex-col gap-1">
              {navItems.map((item) => {
                const count = item.badge ? badges[item.badge] : null
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-[14px] leading-5 transition-colors',
                        isActive
                          ? 'bg-primary/10 text-primary font-semibold'
                          : 'text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]',
                      )
                    }
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <item.icon className="size-[18px] shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {count !== null && count > 0 ? (
                      <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-bold text-[#4B5563]">
                        {count}
                      </span>
                    ) : null}
                  </NavLink>
                )
              })}
            </div>
            <div className="mt-2 border-t border-[#E5E7EB] pt-2">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="text-primary hover:bg-primary/10 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] leading-5 font-medium transition-colors"
              >
                <LogOut className="size-[18px]" />
                Đăng xuất
              </button>
            </div>
          </nav>

          {/* Support box — §5 settings-driven hide-on-absent (hotline gate) */}
          {settings.hotline && (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
              <div className="text-primary flex items-center gap-2 text-[12px] font-semibold tracking-wider uppercase">
                <Headset className="size-4" />
                Hỗ trợ kỹ thuật in 3D
              </div>
              <p className="mt-2 text-[12px] leading-5 text-[#6B7280]">
                Tư vấn vật liệu in{' '}
                <span className="font-medium text-[#111827]">Resin 8K, PLA, PETG</span> và scale tỷ lệ
                mô hình kiến trúc, figurine.
              </p>
              <div className="mt-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-2.5">
                <p className="text-[10px] text-[#6B7280]">
                  {settings.supportHours ? `Hotline (${settings.supportHours})` : 'Hotline'}
                </p>
                <p className="text-primary font-mono text-[12px] font-bold">{settings.hotline}</p>
              </div>
              <Link
                to="/lien-he"
                className="mt-3 inline-flex text-[12px] font-semibold text-[#111827] transition-colors hover:text-primary"
              >
                Cần hỗ trợ in 3D riêng?
              </Link>
            </div>
          )}
        </aside>

        {/* ---------- RIGHT CONTENT ---------- (`<div>`, not `<main>`: the site
            shell in main-layout.tsx already owns the page's single `<main>`) */}
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
