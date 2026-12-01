# Visual Reference Inventory — 3D RUBY Redesign

> Updated: 2026-11-24
> Location: `docs/figma-redesign/refs/latest/` (46 PNG captures)
> Primary visual source: these captures. Figma MCP node reads were rate-limited by the
> Starter plan, so implementation was done against the bitmaps.

## 1. Desktop frames (27)

| File | Frame | Node ID | Maps to |
|---|---|---|---|
| `home.png` | Home | `1:2` | `/` |
| `product-detail.png` | Product detail | `26:565` | `/san-pham/:slug` |
| `product-list.png` | Product list | `47:29851` | `/san-pham` |
| `wishlist.png` | Wishlist | `47:29981` | `/tai-khoan/yeu-thich` |
| `login.png` | Login | `4:153` | `/dang-nhap` |
| `register.png` | Register | `4:233` | `/dang-ky` |
| `forgot-password.png` | Forgot password | `47:30103` | no route |
| `reset-password.png` | Reset password | `47:30152` | no route |
| `account-info.png` | Account | `47:30210` | `/tai-khoan/ho-so` + account shell |
| `orders.png` | Orders | `36:14252` | `/tai-khoan/don-hang` |
| `order-detail.png` | Order detail | `36:14408` | `/tai-khoan/don-hang/:id` |
| `cart.png` | Cart | `36:13746` | cart drawer (no page route) |
| `checkout.png` | Checkout | `36:13907` | `/thanh-toan` |
| `order-success.png` | Order success | `36:14105` | `/thanh-toan-thanh-cong/:id` |
| `contact.png` | Contact | `47:30383` | `/lien-he` |
| `news.png` | News | `47:30504` | `/tin-tuc` |
| `news-detail.png` | News detail | `47:30608` | `/tin-tuc/:slug` |
| `privacy.png` | Privacy | `47:31585` | `/chinh-sach-rieng-tu` |
| `terms.png` | Terms | `47:31679` | `/dieu-khoan-dich-vu` |
| `admin-dashboard.png` | Admin dashboard | `36:14575` | `/admin` |
| `admin-products.png` | Admin products | `36:14815` | `/admin/san-pham` |
| `admin-product-edit.png` | Admin product edit | `47:31279` | `/admin/san-pham/:id` |
| `admin-orders.png` | Admin orders | `36:14998` | `/admin/don-hang` |
| `admin-order-detail.png` | Admin order detail | `47:31428` | order drawer |
| `admin-customers.png` | Admin customers | `47:30718` | `/admin/khach-hang` |
| `admin-reports.png` | Admin reports | `47:30895` | `/admin/bao-cao` |
| `admin-settings.png` | Admin settings | `47:31094` | `/admin/cai-dat` |

## 2. Supporting captures (19)

| File | Purpose |
|---|---|
| `components.png` | shared component sheet |
| `account-menu-1.png` | guest account dropdown |
| `account-menu-2.png` | customer account dropdown |
| `account-menu-3.png` | admin account dropdown |
| `home-1366.png` | Home @1366 |
| `home-1600.png` | Home @1600 |
| `home-768.png` | Home @768 |
| `home-375.png` | Home @375 |
| `home-390.png` | Home @390 |
| `mobile-nav.png` | mobile header |
| `mobile-menu-1.png` | mobile menu (open) |
| `mobile-menu-2.png` | mobile menu (category state) |
| `mobile-menu-3.png` | mobile menu (account state) |
| `mobile-cart.png` | mobile cart drawer |
| `mobile-checkout.png` | mobile checkout |
| `mobile-account.png` | mobile account |
| `mobile-admin-dashboard.png` | mobile admin dashboard |
| `probe-a.png` | MCP export probe (calibration) |
| `probe-b.png` | MCP export probe (calibration) |

All desktop captures are 1440px wide (Home also exported at other widths). The two probe
files are not design frames and are not used as visual targets.

## 3. Asset extraction from the references

| Asset | Method | Output |
|---|---|---|
| Auth split poster | cropped from `login.png` (578×772) | `client/public/assets/auth/auth-poster.png` |
| Hero mecha artwork | cropped from `home.png` | `client/public/assets/home/hero-mecha.png` |
| Register poster (legacy) | cropped from `register.png` | `client/public/assets/auth/register-poster.png` (kept, unused) |

The original image nodes could not be exported after the quota was reached, so these are
cropped from the frame screenshots. No other Figma-only asset was invented; remaining
visual gaps are listed in `PROGRESS.md` §5/§7.

## 4. Current-state screenshots

`docs/figma-redesign/shots/current/` holds Playwright captures used for comparison:

- Storefront: `home-*`, `plp-*`, `pdp-*`, `wishlist-*`, `login-*`, `register-*`,
  `account-*`, `orders-*`, `order-detail-*`, `checkout-*`, `success-*`, `contact-*`,
  `news-*`, `news-detail-*`, `privacy-*`, `terms-*`
- Admin: `admin-dashboard*`, `admin-products*`, `admin-productEdit*`,
  `admin-orders*`, `admin-order-detail`, `admin-customers*`, `admin-reports*`,
  `admin-settings*`, plus the secondary admin pages

## 5. Repository fallback reference (not used as target)

`.stitch/designs/` still holds the previous approved Stitch package. It documents the
**old** design and was not used as the redesign target; Figma is the visual source of truth.
