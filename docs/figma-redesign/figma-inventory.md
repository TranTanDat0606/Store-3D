# Figma Inventory — Store3D / 3D RUBY Redesign

> Status: **captured** — all accessible frames were exported as bitmap references before
> the Figma **Starter-plan tool-call limit** was reached.
> Updated: 2026-11-24

## 1. Source design

| Field | Value |
|---|---|
| Figma file | `rnXBBXpp04gomTH9VMKsTB` |
| Team / seat | Đạt Trần's team — Figma Starter plan |
| Frame width | 1440px desktop, plus 375/390/768/1366/1600 exports for Home |
| Design role | Source of truth for visuals (repository = source of truth for behaviour) |

## 2. Desktop frame inventory

| # | Frame | Node ID | Reference file | Route | Status |
|---|---|---|---|---|---|
| 1 | Home | `1:2` | `home.png` | `/` | implemented |
| 2 | Product detail | `26:565` | `product-detail.png` | `/san-pham/:slug` | implemented |
| 3 | Product list | `47:29851` | `product-list.png` | `/san-pham` | implemented |
| 4 | Wishlist | `47:29981` | `wishlist.png` | `/tai-khoan/yeu-thich` | implemented |
| 5 | Login | `4:153` | `login.png` | `/dang-nhap` | implemented |
| 6 | Register | `4:233` | `register.png` | `/dang-ky` | implemented |
| 7 | Forgot password | `47:30103` | `forgot-password.png` | *no route* | frame only |
| 8 | Reset password | `47:30152` | `reset-password.png` | *no route* | frame only |
| 9 | Account info | `47:30210` | `account-info.png` | `/tai-khoan/ho-so` + shell | implemented |
| 10 | Orders | `36:14252` | `orders.png` | `/tai-khoan/don-hang` | implemented |
| 11 | Order detail | `36:14408` | `order-detail.png` | `/tai-khoan/don-hang/:id` | implemented |
| 12 | Cart | `36:13746` | `cart.png` | cart drawer | reference only (no page route) |
| 13 | Checkout | `36:13907` | `checkout.png` | `/thanh-toan` | implemented |
| 14 | Order success | `36:14105` | `order-success.png` | `/thanh-toan-thanh-cong/:id` | implemented |
| 15 | Contact | `47:30383` | `contact.png` | `/lien-he` | implemented |
| 16 | News | `47:30504` | `news.png` | `/tin-tuc` | implemented |
| 17 | News detail | `47:30608` | `news-detail.png` | `/tin-tuc/:slug` | implemented |
| 18 | Privacy | `47:31585` | `privacy.png` | `/chinh-sach-rieng-tu` | implemented |
| 19 | Terms | `47:31679` | `terms.png` | `/dieu-khoan-dich-vu` | implemented |
| 20 | Admin dashboard | `36:14575` | `admin-dashboard.png` | `/admin` | implemented |
| 21 | Admin products | `36:14815` | `admin-products.png` | `/admin/san-pham` | implemented |
| 22 | Admin product edit | `47:31279` | `admin-product-edit.png` | `/admin/san-pham/:id` | implemented |
| 23 | Admin orders | `36:14998` | `admin-orders.png` | `/admin/don-hang` | implemented |
| 24 | Admin order detail | `47:31428` | `admin-order-detail.png` | order drawer | implemented |
| 25 | Admin customers | `47:30718` | `admin-customers.png` | `/admin/khach-hang` | implemented |
| 26 | Admin reports | `47:30895` | `admin-reports.png` | `/admin/bao-cao` | implemented |
| 27 | Admin settings | `47:31094` | `admin-settings.png` | `/admin/cai-dat` | implemented |

## 3. Supporting captures

| Capture(s) | Purpose |
|---|---|
| `components.png` | shared component sheet (cards, chips, inputs, badges) |
| `account-menu-1.png`, `account-menu-2.png`, `account-menu-3.png` | navbar account dropdown states |
| `home-1366.png`, `home-1600.png`, `home-768.png`, `home-375.png`, `home-390.png` | Home breakpoint exports |
| `mobile-nav.png`, `mobile-menu-1..3.png` | mobile header + menu states |
| `mobile-cart.png`, `mobile-checkout.png`, `mobile-account.png`, `mobile-admin-dashboard.png` | mobile layouts |
| `probe-a.png`, `probe-b.png` | MCP export probes (calibration only — not design frames) |

Totals: **27 desktop frames**, 1 component sheet, 3 menu states, 8 mobile screens,
5 Home exports, 2 probes = **46 reference files**. All desktop routes above are implemented
except the two auth frames with no matching route.

## 4. Extracted design tokens

Applied in `client/src/index.css` and page-level classes:

| Role | Value |
|---|---|
| Page background | `#FFFFFF` |
| Admin main background | `#FFFFFF` |
| Ink / headings | `#111827` |
| Secondary text | `#6B7280` |
| Primary / brand red | `#DC2626` |
| Primary hover | `#B91C1C` |
| Soft red surface | `#FEF2F2` |
| Surface / chips | `#F3F4F6` |
| Hairline border | `#E5E7EB` |
| Footer | `#111827` |
| Success | `#16A34A` |
| Warning | `#F59E0B` |

Type scale observed: 30px admin page title (26px mobile), 24–28px storefront headings,
17–18px section titles, 13–14px body, 10–11px uppercase table labels. Font in Figma is
Inter; the app keeps **Be Vietnam Pro** (open difference).

Radii: cards `12px` (`rounded-xl`), inputs/buttons `8px` (`rounded-lg`), chips `6px`,
avatars `full`. Shadows are minimal — mostly 1px `#E5E7EB` borders.

## 5. Assets

| Asset | Source | Status |
|---|---|---|
| Auth split poster | cropped from `login.png` (578×772) | `client/public/assets/auth/auth-poster.png` — used by login/register |
| Hero mecha artwork | cropped from `home.png` | `client/public/assets/home/hero-mecha.png` — used on Home |
| Register poster (legacy) | cropped from `register.png` | `client/public/assets/auth/register-poster.png` — kept, currently unused |
| Ruby brand mark | existing brand asset | `client/src/components/brand/logo.tsx` + `public/assets/brand` |
| Product/news photography | live API data | served through `resolveImageUrl()` |

The original Figma image nodes could not be exported after the quota was reached, so the
three bitmap visuals above were cropped from the captured frames. No Figma-only asset was
invented; any remaining visual gap is listed in `PROGRESS.md` §5/§7.

## 6. Constraints

- Desktop frames are 1440px; mobile frames exist only for Home, nav/menu, cart, checkout,
  account and the admin dashboard. Other pages were made responsive without a frame.
- Frame slots that reference data the API does not expose are omitted and logged in
  `PROGRESS.md` §5 rather than filled with mock values.
- `forgot-password` / `reset-password` frames have no matching route or endpoint; no route
  was invented for them.
- The cart frame has no app route (cart is a drawer); it informs drawer/card styling only.
