import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Box,
  ExternalLink,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircleQuestion,
  Newspaper,
  Package,
  Settings,
  ShoppingCart,
  Star,
  Ticket,
  Users,
  X,
  Bell,
  ChevronDown,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { contactApi } from '@/services'
import { Logo } from '@/components/brand/logo'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

/** Primary navigation from the Figma admin shell (dashboard `36:14575`). */
const primaryLinks = [
  { to: '/admin', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/admin/san-pham', label: 'Sản phẩm', icon: Package },
  { to: '/admin/don-hang', label: 'Đơn hàng', icon: ShoppingCart },
  { to: '/admin/khach-hang', label: 'Khách hàng', icon: Users },
  { to: '/admin/bao-cao', label: 'Báo cáo', icon: BarChart3 },
  { to: '/admin/cai-dat', label: 'Cài đặt', icon: Settings },
]

/** Every other admin surface stays reachable (functionality preserved). */
const secondaryLinks = [
  { to: '/admin/danh-muc', label: 'Danh mục', icon: Box },
  { to: '/admin/ma-giam-gia', label: 'Mã giảm giá', icon: Ticket },
  { to: '/admin/danh-gia', label: 'Đánh giá', icon: Star },
  { to: '/admin/bai-viet', label: 'Bài viết', icon: Newspaper },
  { to: '/admin/ho-tro', label: 'Hỗ trợ', icon: MessageCircleQuestion },
  { to: '/admin/mini-game', label: 'Mini Game', icon: Gamepad2 },
]

const PAGE_TITLES: Record<string, string> = {
  '/admin': 'Tổng quan',
  '/admin/san-pham': 'Sản phẩm',
  '/admin/danh-muc': 'Danh mục',
  '/admin/don-hang': 'Đơn hàng',
  '/admin/ma-giam-gia': 'Mã giảm giá',
  '/admin/danh-gia': 'Đánh giá',
  '/admin/khach-hang': 'Khách hàng',
  '/admin/bai-viet': 'Bài viết',
  '/admin/ho-tro': 'Hỗ trợ',
  '/admin/mini-game': 'Mini Game',
  '/admin/cai-dat': 'Cài đặt',
  '/admin/bao-cao': 'Báo cáo',
}

function navLinkClass(isActive: boolean) {
  return cn(
    'flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] leading-5 transition-colors duration-150',
    isActive
      ? 'bg-[#FEF2F2] font-semibold text-[#DC2626]'
      : 'font-medium text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]',
  )
}

function SidebarBody({ supportCount, onNavigate }: { supportCount: number; onNavigate?: () => void }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/')
    } catch {
      // The context already surfaced the failure; stay on the current page.
    }
  }

  return (
    <>
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="px-6 pt-6 pb-7">
          <Link to="/" onClick={onNavigate} aria-label="3D RUBY — Trang chủ">
            <Logo variant="mark" alt="3D RUBY" className="h-9" />
          </Link>
        </div>

        <p className="px-6 pb-3 text-[10px] font-semibold tracking-[0.12em] text-[#9CA3AF] uppercase">
          Không gian quản trị
        </p>
        <nav className="flex flex-col gap-0.5 px-3">
          {primaryLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              onClick={onNavigate}
              className={({ isActive }) => navLinkClass(isActive)}
            >
              <link.icon className="size-[18px] shrink-0" aria-hidden="true" />
              {link.label}
              {link.to === '/admin/ho-tro' && supportCount > 0 && (
                <span className="ml-auto rounded-full bg-[#DC2626] px-2 py-0.5 text-[10px] font-bold text-white">
                  {supportCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mx-6 mt-5 border-t border-[#E5E7EB]" />
        <div className="px-3 pt-2">
          <Link
            to="/"
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] leading-5 font-medium text-[#4B5563] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827]"
          >
            <ExternalLink className="size-[18px] shrink-0" aria-hidden="true" />
            Xem cửa hàng
          </Link>
        </div>

        <p className="px-6 pt-4 pb-2 text-[10px] font-semibold tracking-[0.12em] text-[#9CA3AF] uppercase">
          Quản lý khác
        </p>
        <nav className="flex flex-col gap-0.5 px-3 pb-4">
          {secondaryLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={onNavigate}
              className={({ isActive }) => navLinkClass(isActive)}
            >
              <link.icon className="size-[18px] shrink-0" aria-hidden="true" />
              {link.label}
              {link.to === '/admin/ho-tro' && supportCount > 0 && (
                <span className="ml-auto rounded-full bg-[#DC2626] px-2 py-0.5 text-[10px] font-bold text-white">
                  {supportCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-[#E5E7EB] px-3 py-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-[13px] text-[#DC2626] transition-colors hover:bg-[#FEF2F2]"
        >
          <LogOut className="size-[18px]" aria-hidden="true" />
          Đăng xuất
        </button>
        <p className="truncate px-3 pt-1 text-[11px] text-[#9CA3AF]">{user?.email}</p>
      </div>
    </>
  )
}

export function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [supportCount, setSupportCount] = useState(0)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const navHamburgerRef = useRef<HTMLButtonElement>(null)
  const navDrawerRef = useRef<HTMLDivElement>(null)
  const wasNavOpen = useRef(false)

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/')
    } catch {
      // The context already surfaced the failure; stay on the current page.
    }
  }

  useEffect(() => {
    setMobileNavOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileNavOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false)
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    navDrawerRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prevOverflow
    }
  }, [mobileNavOpen])

  useEffect(() => {
    if (mobileNavOpen) {
      wasNavOpen.current = true
    } else if (wasNavOpen.current) {
      wasNavOpen.current = false
      navHamburgerRef.current?.focus()
    }
  }, [mobileNavOpen])

  useEffect(() => {
    contactApi.adminCountNew().then(setSupportCount).catch(() => {})
    const interval = setInterval(() => {
      contactApi.adminCountNew().then(setSupportCount).catch(() => {})
    }, 60000)
    return () => clearInterval(interval)
  }, [])

  const title =
    PAGE_TITLES[pathname] ??
    (pathname.startsWith('/admin/san-pham/') ? 'Chi tiết sản phẩm' : 'Quản trị')

  const initials = (user?.fullname ?? 'A')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('')

  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <div className="flex min-h-screen">
        {/* Desktop sidebar — white surface, 260px per Figma admin shell */}
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col justify-between border-r border-[#E5E7EB] bg-white lg:flex">
          <SidebarBody supportCount={supportCount} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar — breadcrumb + admin cluster */}
          <header className="sticky top-0 z-30 h-[72px] border-b border-[#E5E7EB] bg-white lg:h-[64px]">
            <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  ref={navHamburgerRef}
                  onClick={() => setMobileNavOpen(true)}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#111827] lg:hidden"
                  aria-label="Mở menu"
                >
                  <Menu className="size-5" />
                </button>
                <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13px]">
                  <span className="shrink-0 text-[#6B7280]">Quản trị</span>
                  <span className="text-[#D1D5DB]" aria-hidden="true">
                    /
                  </span>
                  <span className="truncate font-medium text-[#111827]">{title}</span>
                </nav>
              </div>

              <div className="flex shrink-0 items-center gap-3 sm:gap-4">
                <Link
                  to="/admin/ho-tro"
                  className="relative flex size-10 items-center justify-center rounded-full text-[#4B5563] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827]"
                  aria-label="Hỗ trợ chưa xử lý"
                >
                  <Bell className="size-5" aria-hidden="true" />
                  {supportCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 flex size-2 rounded-full bg-[#DC2626]" />
                  )}
                </Link>
                <div className="hidden h-8 w-px bg-[#E5E7EB] sm:block" aria-hidden="true" />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center gap-2.5 rounded-md px-1 py-1 text-left transition-colors hover:bg-[#F9FAFB] focus-visible:ring-2 focus-visible:ring-[#DC2626]/30 focus-visible:outline-none"
                      aria-label="Tài khoản quản trị"
                    >
                      <span className="flex h-9 min-w-9 shrink-0 items-center justify-center rounded-md bg-[#FEE2E2] px-2 text-[11px] font-bold tracking-wider text-[#DC2626]">
                        {user?.role === 'admin' ? 'AD' : initials || 'AD'}
                      </span>
                      <span className="hidden text-left sm:block">
                        <span className="block text-[13px] leading-tight font-semibold text-[#111827]">
                          {user?.role === 'admin' ? 'Quản trị viên' : (user?.fullname ?? 'Quản trị viên')}
                        </span>
                        <span className="block text-[11px] leading-tight text-[#6B7280]">3D RUBY</span>
                      </span>
                      <ChevronDown className="hidden size-4 text-[#9CA3AF] sm:block" aria-hidden="true" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    sideOffset={8}
                    className="w-52 rounded-xl border-[#E5E7EB] bg-white p-1.5 shadow-[0_12px_40px_rgba(17,24,39,0.14)]"
                  >
                    <DropdownMenuItem
                      onClick={() => navigate('/')}
                      className="h-10 cursor-pointer rounded-lg px-3 text-[13px] font-medium text-[#111827] focus:bg-[#F9FAFB]"
                    >
                      <ExternalLink className="size-4 text-[#6B7280]" aria-hidden="true" />
                      Xem cửa hàng
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={handleLogout}
                      className="h-10 cursor-pointer rounded-lg px-3 text-[13px] font-medium text-[#DC2626] focus:bg-[#FEF2F2] focus:text-[#DC2626]"
                    >
                      <LogOut className="size-4" aria-hidden="true" />
                      Đăng xuất
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </header>

          {/* Mobile slide-out nav */}
          {mobileNavOpen && (
            <>
              <div
                className="fixed inset-0 z-40 bg-black/30 lg:hidden"
                onClick={() => setMobileNavOpen(false)}
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Thực đơn quản trị"
                ref={navDrawerRef}
                tabIndex={-1}
                className="fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[#E5E7EB] bg-white shadow-xl focus:outline-none lg:hidden"
              >
                <div className="flex items-center justify-between pr-3 pl-5 pt-4">
                  <span className="sr-only">Điều hướng quản trị</span>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    className="ml-auto flex min-h-11 min-w-11 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-50 hover:text-[#111827]"
                    aria-label="Đóng menu"
                  >
                    <X className="size-5" />
                  </button>
                </div>
                <SidebarBody supportCount={supportCount} onNavigate={() => setMobileNavOpen(false)} />
              </div>
            </>
          )}

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
