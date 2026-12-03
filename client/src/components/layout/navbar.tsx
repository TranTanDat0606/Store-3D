import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import {
  Search,
  ShoppingBag,
  Heart,
  User,
  Menu,
  X,
  ImageOff,
  Ticket,
  Home,
  Box,
  Newspaper,
  Phone,
  Gift,
} from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useWishlist } from '@/contexts/WishlistContext'
import { useMiniGame } from '@/contexts/MiniGameContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDebounce } from '@/hooks/useDebounce'
import type { Product } from '@/types'
import { formatCurrency, resolveImageUrl } from '@/lib'
import { Logo } from '@/components/brand/logo'

/**
 * Header rebuilt from Figma frame `1:2 — 3D RUBY — Trang chủ` (header 1440×69).
 * Visual: white bar, wide RUBY wordmark left, centered nav, icon-only actions right.
 * Behaviour preserved 1:1 from the previous shell: search suggestions (Ctrl+K),
 * cart drawer, wishlist, auth dropdown, mobile drawer + focus handling.
 */

function SearchSuggestions({ products, query, onSelect }: { products: Product[]; query: string; onSelect: () => void }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-primary">
          <Search className="size-3.5 shrink-0" />
          <span className="truncate">Sản phẩm gợi ý cho “{query}”</span>
        </span>
        <span className="shrink-0 text-[11px] text-muted-foreground">{products.length} gợi ý</span>
      </div>
      <ul className="max-h-96 overflow-y-auto p-2">
        {products.map((p) => (
          <li key={p._id}>
            <Link
              to={`/san-pham/${p.slug}`}
              onClick={onSelect}
              className="group flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-secondary"
            >
              <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-secondary">
                {p.images[0] ? (
                  <img src={resolveImageUrl(p.images[0])} alt={p.name} loading="lazy" className="size-full object-cover" />
                ) : (
                  <ImageOff className="size-5 text-muted-foreground" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-semibold transition-colors group-hover:text-primary">{p.name}</p>
              </div>
              <span className="shrink-0 text-sm font-bold text-primary tabular-nums">{formatCurrency(p.salePrice)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="border-t border-border p-2">
        <Link
          to={`/san-pham?search=${encodeURIComponent(query)}`}
          onClick={onSelect}
          className="flex items-center justify-center gap-1 rounded-lg bg-secondary px-3 py-2 text-center text-xs font-bold text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          Xem tất cả kết quả tìm kiếm cho “{query}”
        </Link>
      </div>
    </div>
  )
}

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth()
  const { totalItems, openCart } = useCart()
  const { products: wishlist } = useWishlist()
  const { count: pendingPlays, openInvite } = useMiniGame()
  const navigate = useNavigate()
  const { pathname, state: locationState } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  const isActive = (path: string, exact = false) => {
    if (exact) return pathname === path
    return pathname === path || pathname.startsWith(path + '/')
  }

  const [search, setSearch] = useState(searchParams.get('search') ?? '')
  const debouncedSearch = useDebounce(search, 300)
  const [searchResults, setSearchResults] = useState<Product[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const desktopSearchRef = useRef<HTMLInputElement>(null)
  const hamburgerRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const wasMobileOpen = useRef(false)

  useEffect(() => {
    if (!debouncedSearch.trim()) {
      setSearchResults([])
      return
    }
    let cancelled = false
    void import('@/services/productApi').then(({ productApi }) =>
      productApi.list({ search: debouncedSearch.trim(), limit: 8 }).then(({ data }) => {
        if (!cancelled) setSearchResults(data)
      })
    )
    return () => {
      cancelled = true
    }
  }, [debouncedSearch])

  useEffect(() => {
    // Live URL sync only on the product list; on other pages the header search
    // is a submit-to-navigate field so typing never yanks the user off the page.
    if (pathname !== '/san-pham') return
    const params = new URLSearchParams(searchParams)
    const hasSearch = search.trim().length > 0
    if (hasSearch) {
      params.set('search', search.trim())
      params.set('page', '1')
    } else {
      params.delete('search')
      params.delete('page')
    }
    if (params.toString() === searchParams.toString()) return
    setSearchParams(params, { replace: true, state: locationState })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, pathname])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        desktopSearchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setShowSuggestions(false)
    setSearchResults([])
    setSearchOpen(false)
    const q = search.trim()
    if (!q) return
    if (pathname === '/san-pham') {
      const params = new URLSearchParams(searchParams)
      params.set('search', q)
      params.set('page', '1')
      setSearchParams(params)
    } else {
      navigate(`/san-pham?search=${encodeURIComponent(q)}`)
    }
  }

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/')
    } catch {
      // The context already surfaced the failure; stay on the current page.
    }
  }

  const closeMobile = () => setMobileOpen(false)

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    drawerRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prevOverflow
    }
  }, [mobileOpen])

  useEffect(() => {
    if (mobileOpen) {
      wasMobileOpen.current = true
    } else if (wasMobileOpen.current) {
      wasMobileOpen.current = false
      hamburgerRef.current?.focus()
    }
  }, [mobileOpen])

  const desktopLinkClass = (active: boolean) =>
    `relative text-[14px] transition-colors duration-200 ${
      active ? 'font-semibold text-foreground' : 'font-medium text-foreground/80 hover:text-foreground'
    }`

  const mobileLinkClass = (active: boolean) =>
    `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors ${
      active ? 'bg-primary/5 font-bold text-primary' : 'font-medium text-foreground hover:bg-secondary'
    }`

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border bg-background">
        <div className="mx-auto flex h-[69px] max-w-[1360px] items-center gap-3 px-4 sm:px-6 lg:h-[63px] lg:px-10">
          <Button
            variant="ghost"
            size="icon"
            className="mr-1 min-h-11 min-w-11 text-foreground hover:bg-secondary lg:hidden"
            ref={hamburgerRef}
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Mở menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>

          <Link to="/" className="flex shrink-0 items-center" aria-label="3D RUBY — Trang chủ">
            <Logo variant="mark" alt="3D RUBY" className="h-9 lg:h-[38px]" />
          </Link>

          {/* Desktop navigation — matches the Figma header (home / responsive frames) */}
          <nav className="ml-4 hidden items-center gap-6 lg:flex xl:ml-8 xl:gap-7">
            <Link to="/" className={desktopLinkClass(isActive('/', true))}>
              Trang chủ
            </Link>
            <Link to="/san-pham" className={desktopLinkClass(isActive('/san-pham') && searchParams.get('sort') !== 'best-selling')}>
              Sản phẩm
            </Link>
            <Link
              to="/san-pham?sort=best-selling"
              className={desktopLinkClass(pathname === '/san-pham' && searchParams.get('sort') === 'best-selling')}
            >
              Hot Sale
            </Link>
            <Link to="/tin-tuc" className={desktopLinkClass(isActive('/tin-tuc'))}>
              Tin tức
            </Link>
            <Link to="/lien-he" className={desktopLinkClass(isActive('/lien-he'))}>
              Liên hệ
            </Link>
          </nav>

          {/* Inline search — visible on desktop per Figma, icon-only on mobile */}
          <form onSubmit={submitSearch} className="relative ml-auto hidden w-[180px] lg:block xl:w-[300px]">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={desktopSearchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mô hình, chủ đề…"
              aria-label="Tìm kiếm sản phẩm"
              className="h-9 rounded-lg border-transparent bg-secondary pr-3 pl-10 text-[13px] focus-visible:border-border"
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => { setShowSuggestions(false); setSearchResults([]) }, 200)}
            />
            {showSuggestions && search.trim() && searchResults.length > 0 && (
              <div className="absolute top-full left-0 z-50 mt-2 w-[min(90vw,380px)] overflow-hidden rounded-xl border border-border bg-popover shadow-xl">
                <SearchSuggestions
                  products={searchResults}
                  query={search.trim()}
                  onSelect={() => {
                    setShowSuggestions(false)
                    setSearchResults([])
                  }}
                />
              </div>
            )}
          </form>

          {/* Right actions — icon-only per Figma */}
          <div className="ml-auto flex items-center gap-0.5 lg:ml-0 sm:gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="min-h-11 min-w-11 text-foreground hover:bg-secondary lg:hidden"
              aria-label="Tìm kiếm"
              title="Tìm kiếm"
              onClick={() => {
                setSearchOpen((v) => !v)
                window.setTimeout(() => document.getElementById('navbar-mobile-search')?.focus(), 30)
              }}
            >
              <Search className="size-5" />
            </Button>

            {isAuthenticated && pendingPlays > 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="text-primary hover:bg-primary/10 relative min-h-11 min-w-11"
                aria-label={`Bạn có ${pendingPlays} lượt chơi mini-game đang chờ`}
                title={`${pendingPlays} lượt chơi mini-game đang chờ`}
                onClick={openInvite}
              >
                <Gift className="size-5" />
                <span className="bg-primary text-primary-foreground absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold">
                  {pendingPlays > 9 ? '9+' : pendingPlays}
                </span>
              </Button>
            )}

            {isAuthenticated && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="min-h-11 min-w-11 text-foreground hover:bg-secondary"
                    aria-label="Tài khoản"
                  >
                    <User className="size-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="w-[304px] rounded-xl border-[#E5E7EB] bg-white p-0 shadow-[0_12px_40px_rgba(17,24,39,0.14)]"
                >
                  {/* Header — name + email (customer) / role (admin), Figma account-menu-2 */}
                  <div className="flex items-start justify-between gap-3 px-5 pt-5">
                    <div className="min-w-0">
                      <p className="truncate text-[16px] leading-6 font-bold text-[#111827]">
                        {user.role === 'admin' ? 'Quản trị viên' : user.fullname}
                      </p>
                      <p className="mt-0.5 truncate text-[12px] leading-5 text-[#6B7280]">
                        {user.role === 'admin' ? 'Không gian quản trị · 3D RUBY' : user.email}
                      </p>
                    </div>
                    <DropdownMenuItem
                      aria-label="Đóng menu"
                      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md p-0 text-[#9CA3AF] focus:bg-[#F3F4F6] focus:text-[#111827]"
                    >
                      <X className="size-4" />
                    </DropdownMenuItem>
                  </div>

                  <div className="mt-4 flex flex-col gap-0.5 px-2.5 pb-2.5">
                    {(user.role === 'admin'
                      ? [
                          { label: 'Tổng quan quản trị', to: '/admin' },
                          { label: 'Quản lý sản phẩm', to: '/admin/san-pham' },
                          { label: 'Quản lý đơn hàng', to: '/admin/don-hang' },
                          { label: 'Tài khoản của tôi', to: '/tai-khoan' },
                        ]
                      : [
                          { label: 'Thông tin tài khoản', to: '/tai-khoan' },
                          { label: 'Đơn hàng của tôi', to: '/tai-khoan/don-hang' },
                          { label: 'Địa chỉ giao hàng', to: '/tai-khoan/ho-so' },
                          { label: 'Sản phẩm yêu thích', to: '/tai-khoan/yeu-thich' },
                        ]
                    ).map((item) => (
                      <DropdownMenuItem
                        key={item.label}
                        onClick={() => navigate(item.to)}
                        className="h-11 cursor-pointer rounded-lg px-3 text-[14px] leading-5 font-medium text-[#111827] focus:bg-[#FAFAFA] focus:text-[#111827]"
                      >
                        {item.label}
                      </DropdownMenuItem>
                    ))}

                    <DropdownMenuItem
                      onClick={handleLogout}
                      className="mt-2 h-11 cursor-pointer rounded-lg bg-[#FEF2F2] px-3 text-[14px] leading-5 font-semibold text-[#DC2626] focus:bg-[#FEE2E2] focus:text-[#DC2626]"
                    >
                      Đăng xuất
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="min-h-11 min-w-11 text-foreground hover:bg-secondary"
                    aria-label="Tài khoản"
                    title="Đăng nhập"
                  >
                    <User className="size-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="w-[304px] rounded-xl border-[#E5E7EB] bg-white p-0 shadow-[0_12px_40px_rgba(17,24,39,0.14)]"
                >
                  <div className="flex items-start justify-between gap-3 px-5 pt-5">
                    <div className="min-w-0">
                      <p className="truncate text-[16px] leading-6 font-bold text-[#111827]">
                        Chào mừng đến 3D RUBY
                      </p>
                      <p className="mt-0.5 text-[12px] leading-5 text-[#6B7280]">
                        Đăng nhập để quản lý đơn hàng
                      </p>
                    </div>
                    <DropdownMenuItem
                      aria-label="Đóng menu"
                      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md p-0 text-[#9CA3AF] focus:bg-[#F3F4F6] focus:text-[#111827]"
                    >
                      <X className="size-4" />
                    </DropdownMenuItem>
                  </div>
                  <div className="px-5 pt-4 pb-5">
                    <DropdownMenuItem
                      onClick={() => navigate('/dang-nhap')}
                      className="h-11 cursor-pointer justify-center rounded-lg bg-primary text-[14px] leading-5 font-semibold text-white focus:bg-primary/90 focus:text-white"
                    >
                      Đăng nhập
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => navigate('/dang-ky')}
                      className="mt-1 h-11 cursor-pointer justify-center rounded-lg text-[14px] leading-5 font-semibold text-[#111827] focus:bg-[#FAFAFA] focus:text-[#111827]"
                    >
                      Tạo tài khoản
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <Button
              variant="ghost"
              size="icon"
              onClick={openCart}
              aria-label="Giỏ hàng"
              title="Giỏ hàng"
              className="relative min-h-11 min-w-11 text-foreground hover:bg-secondary"
            >
              <span className="relative inline-flex items-center justify-center">
                <ShoppingBag className="size-5" />
                <span className="absolute -top-2 -right-2 flex size-[18px] items-center justify-center rounded-[4px] bg-[#111827] px-1 text-[10px] leading-none font-bold text-white">
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              </span>
            </Button>
          </div>
        </div>

        {/* Desktop search panel (icon-only header matches Figma; search stays functional) */}
        {searchOpen && (
          <div className="absolute inset-x-0 top-full border-b border-border bg-background shadow-lg">
            <div className="mx-auto max-w-[1360px] px-4 py-4 sm:px-6 lg:px-10">
              <form onSubmit={submitSearch} className="relative mx-auto max-w-2xl">
                <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="navbar-mobile-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm kiếm mô hình, Gundam, Transformer..."
                  aria-label="Tìm kiếm sản phẩm"
                  className="h-11 rounded-lg border-border bg-secondary pl-10 text-sm"
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => { setShowSuggestions(false); setSearchResults([]) }, 200)}
                />
                {showSuggestions && search.trim() && (
                  <div className="absolute top-full left-0 z-50 mt-2 w-full overflow-hidden rounded-xl border border-border bg-popover shadow-xl">
                    <SearchSuggestions
                      products={searchResults}
                      query={search.trim()}
                      onSelect={() => {
                        setShowSuggestions(false)
                        setSearchResults([])
                        setSearchOpen(false)
                      }}
                    />
                  </div>
                )}
              </form>
            </div>
          </div>
        )}
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={closeMobile} aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu điều hướng"
            ref={drawerRef}
            tabIndex={-1}
            className="absolute inset-y-0 left-0 flex w-[88%] max-w-[340px] flex-col overflow-y-auto border-r border-border bg-background p-5 shadow-2xl focus:outline-none"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <Link to="/" onClick={closeMobile} className="flex shrink-0 items-center" aria-label="3D RUBY — Trang chủ">
                <Logo variant="mark" alt="3D RUBY" className="h-8" />
              </Link>
              <button
                type="button"
                onClick={closeMobile}
                aria-label="Đóng menu"
                className="flex min-h-11 min-w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={submitSearch} className="relative mt-4">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mô hình..."
                aria-label="Tìm kiếm sản phẩm"
                className="rounded-lg border-border bg-secondary py-2.5 pl-9 text-sm"
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => { setShowSuggestions(false); setSearchResults([]) }, 200)}
              />
              {showSuggestions && search.trim() && (
                <div className="absolute top-full left-0 z-50 mt-2 w-full overflow-hidden rounded-xl border border-border bg-popover shadow-lg">
                  <SearchSuggestions
                    products={searchResults}
                    query={search.trim()}
                    onSelect={() => {
                      setShowSuggestions(false)
                      setSearchResults([])
                    }}
                  />
                </div>
              )}
            </form>

            <nav className="mt-5 flex flex-col gap-1">
              <Link to="/" onClick={closeMobile} className={mobileLinkClass(isActive('/', true))}>
                <span className="flex items-center gap-2.5">
                  <Home className="size-4" />
                  Trang chủ
                </span>
              </Link>
              <Link to="/san-pham" onClick={closeMobile} className={mobileLinkClass(isActive('/san-pham') && searchParams.get('sort') !== 'best-selling')}>
                <span className="flex items-center gap-2.5">
                  <Box className="size-4" />
                  Sản phẩm
                </span>
              </Link>
              <Link
                to="/san-pham?sort=best-selling"
                onClick={closeMobile}
                className={mobileLinkClass(pathname === '/san-pham' && searchParams.get('sort') === 'best-selling')}
              >
                <span className="flex items-center gap-2.5">
                  <Ticket className="size-4" />
                  Hot Sale
                </span>
              </Link>
              <Link to="/tin-tuc" onClick={closeMobile} className={mobileLinkClass(isActive('/tin-tuc'))}>
                <span className="flex items-center gap-2.5">
                  <Newspaper className="size-4" />
                  Tin tức
                </span>
              </Link>
              <Link to="/lien-he" onClick={closeMobile} className={mobileLinkClass(isActive('/lien-he', true))}>
                <span className="flex items-center gap-2.5">
                  <Phone className="size-4" />
                  Liên hệ
                </span>
              </Link>
              <Link to="/tai-khoan/yeu-thich" onClick={closeMobile} className={mobileLinkClass(isActive('/tai-khoan/yeu-thich', true))}>
                <span className="flex items-center gap-2.5">
                  <Heart className="size-4" />
                  Yêu thích
                  {wishlist.length > 0 && <span className="text-[11px] text-muted-foreground">({wishlist.length})</span>}
                </span>
              </Link>
            </nav>

            <div className="mt-auto border-t border-border pt-4">
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={() => {
                    closeMobile()
                    navigate('/dang-nhap')
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <User className="size-4" />
                  Đăng nhập / Đăng ký
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
