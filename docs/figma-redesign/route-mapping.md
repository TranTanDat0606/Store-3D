# Store3D Route Mapping — Existing App vs Figma

> Updated: 2026-11-24
> Routes: `client/src/App.tsx` (branch `redesign/figma-full`)
> Figma: 27 desktop frames + 19 supporting captures — see
> [`figma-inventory.md`](./figma-inventory.md)

## 1. Classification legend

| Class | Meaning | Applied rule |
|---|---|---|
| **A** | Figma frame captured and implemented | Screen rebuilt to the reference; behaviour unchanged |
| **B** | Frame exists but has no matching route/behaviour | Not invented — omitted or mapped honestly |
| **C** | No Figma frame exists for the route | Existing UI kept, aligned to the shared shell/tokens |

No route was deleted or downgraded because it is absent from the captured set.

## 2. Public + customer routes

| # | Route | Layout / guard | Page component | Figma | Class |
|---|---|---|---|---|---|
| 1 | `/` | MainLayout / public | `pages/home-page.tsx` | `1:2` | **A** |
| 2 | `/san-pham` | MainLayout / public | `pages/product-list-page.tsx` | `47:29851` | **A** |
| 3 | `/san-pham/:slug` | MainLayout / public | `pages/product-detail-page.tsx` | `26:565` | **A** |
| 4 | `/dat-in-theo-yeu-cau` | MainLayout / public | `pages/custom-order/custom-order-create-page.tsx` | — | C |
| 5 | `/yeu-cau-in/:requestCode` | MainLayout / token | `pages/custom-order/custom-order-detail-page.tsx` | — | C |
| 6 | `/lien-he` | MainLayout / public | `pages/contact-page.tsx` | `47:30383` | **A** |
| 7 | `/tin-tuc` | MainLayout / public | `pages/news-page.tsx` | `47:30504` | **A** |
| 8 | `/tin-tuc/:slug` | MainLayout / public | `pages/news-detail-page.tsx` | `47:30608` | **A** |
| 9 | `/dang-nhap` | GuestOnlyRoute | `pages/auth/login-page.tsx` | `4:153` | **A** |
| 10 | `/dang-ky` | GuestOnlyRoute | `pages/auth/register-page.tsx` | `4:233` | **A** |
| 11 | `/thanh-toan` | Public / server-guarded | `pages/checkout-page.tsx` | `36:13907` | **A** |
| 12 | `/thanh-toan-thanh-cong/:id` | ProtectedRoute | `pages/order-success-page.tsx` | `36:14105` | **A** |
| 13 | `/thanh-toan-qr/:id` | ProtectedRoute | `pages/qr-payment-page.tsx` | checkout/payment states | **A** |
| 14 | `/danh-gia/:slug` | ProtectedRoute | `pages/review-form-page.tsx` | — | C |
| 15 | `/tai-khoan` | AccountLayout / protected | `pages/account/dashboard-page.tsx` | `47:30210` (shell) | **A** |
| 16 | `/tai-khoan/don-hang` | AccountLayout / protected | `pages/account/orders-page.tsx` | `36:14252` | **A** |
| 17 | `/tai-khoan/don-hang/:id` | AccountLayout / protected | `pages/account/order-detail-page.tsx` | `36:14408` | **A** |
| 18 | `/tai-khoan/yeu-thich` | AccountLayout / protected | `pages/account/wishlist-page.tsx` | `47:29981` | **A** |
| 19 | `/tai-khoan/ho-so` | AccountLayout / protected | `pages/account/profile-page.tsx` | `47:30210` | **A** |
| 20 | `/tai-khoan/mat-khau` | AccountLayout / protected | `pages/account/change-password-page.tsx` | no standalone frame | C |
| 21 | `/tai-khoan/ma-giam-gia` | AccountLayout / protected | `pages/account/coupons-page.tsx` | account shell | C |
| 22 | `/chinh-sach-rieng-tu` | MainLayout / public | `pages/legal/privacy-page.tsx` | `47:31585` | **A** |
| 23 | `/dieu-khoan-dich-vu` | MainLayout / public | `pages/legal/terms-page.tsx` | `47:31679` | **A** |
| 24 | `*` | MainLayout / public | `pages/not-found-page.tsx` | — | C |

Notes:

- `cart.png` (`36:13746`) has **no route**: the app only has a cart drawer. The frame is
  used for drawer/card styling only.
- `forgot-password.png` (`47:30103`) and `reset-password.png` (`47:30152`) have no route or
  endpoint — no page was invented (class B).
- `/tai-khoan/mat-khau` is kept as a separate page even though Figma merges it into the
  Account frame; the existing route split is preserved.

## 3. Admin routes

| # | Route | Page component | Figma | Class |
|---|---|---|---|---|
| 25 | `/admin` | `pages/admin/dashboard-page.tsx` | `36:14575` + mobile | **A** |
| 26 | `/admin/san-pham` | `pages/admin/products-page.tsx` | `36:14815` | **A** |
| 27 | `/admin/san-pham/:id` | `pages/admin/product-edit-page.tsx` | `47:31279` | **A** |
| 28 | `/admin/danh-muc` | `pages/admin/categories-page.tsx` | — | C |
| 29 | `/admin/don-hang` | `pages/admin/orders-page.tsx` (+ detail drawer) | `36:14998`, `47:31428` | **A** |
| 30 | `/admin/custom-orders` | `pages/admin/custom-orders-page.tsx` | — | C |
| 31 | `/admin/ma-giam-gia` | `pages/admin/coupons-page.tsx` | — | C |
| 32 | `/admin/danh-gia` | `pages/admin/reviews-page.tsx` | — | C |
| 33 | `/admin/khach-hang` | `pages/admin/users-page.tsx` | `47:30718` | **A** |
| 34 | `/admin/bai-viet` | `pages/admin/news-page.tsx` | — | C |
| 35 | `/admin/ho-tro` | `pages/admin/support-page.tsx` | — | C |
| 36 | `/admin/mini-game` | `pages/admin/mini-game-page.tsx` | — | C |
| 37 | `/admin/cai-dat` | `pages/admin/settings-page.tsx` | `47:31094` | **A** |
| 38 | `/admin/bao-cao` | `pages/admin/reports-page.tsx` | `47:30895` | **A** |

`/admin/bao-cao` is the only new admin route: the Figma "Báo cáo" frame had no existing
route, and the page is built exclusively from existing `statsApi` endpoints.

## 4. Global / cross-route surfaces

| Surface | Owner | Figma | State |
|---|---|---|---|
| Navbar + search | `components/layout/navbar.tsx` | home frame | rebuilt (white bar, inline search desktop, icon mobile) |
| Account dropdown | `components/layout/*` | `account-menu-1..3` | rebuilt for guest / customer / admin |
| Footer | `components/layout/footer.tsx` | home frame | rebuilt (dark navy) |
| Product card | `components/product/product-card.tsx` | home / PLP | `default` + `tile` variants |
| Pagination | `components/common/pagination.tsx` | lists | `summary` variant added |
| Cart drawer | `components/cart/cart-drawer.tsx` | `cart.png` | restyled to the frame language |
| AI chat launcher + panel | `components/chat/*`, `hooks/useChat.ts` | — | unchanged |
| Mini-game modal | `components/mini-game/mini-game-modal.tsx` | — | unchanged |
| Auth guards | `routes/guards.tsx` | — | unchanged |
| Toasts | `sonner` (`theme="light"`) | — | light theme |
| Admin shell | `layouts/admin-layout.tsx` | all admin frames | rebuilt (260px sidebar, AD avatar, dropdown) |

## 5. Design tokens in code (current)

`client/src/index.css`, Tailwind v4 `@theme inline`:

- Background `#FFFFFF`; foreground `#111827`; muted foreground `#6B7280`
- Primary `#DC2626`; accent `#EF4444`; destructive `#DC2626`
- Success `#16A34A`; warning `#F59E0B`
- Surface/muted `#F3F4F6`; border `#E5E7EB`
- Footer / inverse `#111827`
- Radius `0.625rem`; cards use `rounded-xl` (12px)
- Font: Be Vietnam Pro (Figma uses Inter — open difference)
- A `.dark` block remains as a token-only fallback; the app ships light

## 6. Behavioural invariants preserved

From `.ai/CANONICAL_CONTEXT.md`:

- C1: no 3D libraries; C2: Vietnamese copy; C3: no client test infra assumed
- C4: cookie JWT only; C5: contexts unchanged; C6: client cannot set payment status
- C7: all DB images pass through `resolveImageUrl()`

Also preserved: custom print orders + attachments, VietQR polling and webhook simulation,
mini-game server-validated rewards, settings-driven contact/footer, server-side
search/filter/pagination on every list page, last-admin protection and self-protection on
the admin customer page, guest→login dialog on cart/wishlist actions, and the checkout
totals that remain server-derived.
