# Redesign Progress — 3D RUBY / Store3D

> Branch: `redesign/figma-full` (uncommitted)
> Updated: 2026-11-24
> Visual source of truth: Figma file `rnXBBXpp04gomTH9VMKsTB`
> Behavioural source of truth: this repository (no backend/contract changes)

## 1. Where the references stand

| Item | Result |
|---|---|
| Figma captures in `refs/latest/` | **46 files** — 27 desktop frames, 1 component sheet, 3 account-menu states, 8 mobile screens, 5 Home breakpoint exports, 2 MCP probe screenshots |
| Primary visual source | `refs/latest/*.png` (bitmap captures; Figma MCP Starter quota allowed only a few node reads per session) |
| Mobile / tablet frames | Present for: home (375/390/768/1366/1600), nav, menu states 1–3, cart, checkout, account, admin dashboard |
| Remaining Figma reads | Blocked by the Starter-plan tool-call limit; no further node export available |

The 44 design captures and the two probe images are listed in
[`reference-inventory.md`](./reference-inventory.md).

## 2. Implemented and visually compared

| Route / surface | Figma frame | Reference | State | Verification |
|---|---|---|---|---|
| `/` | `1:2` | `home.png` + `home-1366/1600/375/390/768.png` | Done | desktop + 4 breakpoints |
| Navbar + account dropdowns | `1:2`, `account-menu-1..3` | `account-menu-*.png` | Done | guest / customer / admin states |
| `/san-pham` | `47:29851` | `product-list.png` | Done | desktop + mobile |
| `/san-pham/:slug` | `26:565` | `product-detail.png` | Done | desktop + mobile |
| `/tai-khoan/yeu-thich` | `47:29981` | `wishlist.png` | Done | desktop |
| `/dang-nhap` | `4:153` | `login.png` | Done | split poster layout |
| `/dang-ky` | `4:233` | `register.png` | Done | split poster layout |
| `/tai-khoan` shell + `/ho-so` | `47:30210` | `account-info.png` | Done | sidebar + profile form |
| `/tai-khoan/mat-khau` | (no frame) | — | Done | shell-consistent |
| `/tai-khoan` dashboard | — | `account-info.png` | Done | sidebar shell |
| `/tai-khoan/don-hang` | `36:14252` | `orders.png` | Done | list + pagination |
| `/tai-khoan/don-hang/:id` | `36:14408` | `order-detail.png` | Done | timeline from real fields |
| `/tai-khoan/ma-giam-gia` | — | account frames | Done | shell-consistent |
| `/thanh-toan` | `36:13907` | `checkout.png` | Done | VietQR + COD, real totals |
| `/thanh-toan-thanh-cong/:id` | `36:14105` | `order-success.png` | Done | mini-game row kept |
| `/thanh-toan-qr/:id` | — | — | Done | unchanged behaviour |
| `/lien-he` | `47:30383` | `contact.png` | Done | form + FAQ + uploader |
| `/tin-tuc` | `47:30504` | `news.png` | Done | featured + 5:3 grid |
| `/tin-tuc/:slug` | `47:30608` | `news-detail.png` | Done | left TOC + 2 related |
| `/chinh-sach-rieng-tu` | `47:31585` | `privacy.png` | Done | legal layout |
| `/dieu-khoan-dich-vu` | `47:31679` | `terms.png` | Done | legal layout |
| `/admin` | `36:14575` | `admin-dashboard.png`, `mobile-admin-dashboard.png` | Done | desktop + mobile |
| `/admin/san-pham` | `36:14815` | `admin-products.png` | Done | desktop + mobile table scroll |
| `/admin/san-pham/:id` | `47:31279` | `admin-product-edit.png` | Done | 2-col form, sticky save |
| `/admin/don-hang` | `36:14998` | `admin-orders.png` | Done | KPI + filters + table |
| admin order drawer | `47:31428` | `admin-order-detail.png` | Done | 900px two-column drawer |
| `/admin/khach-hang` | `47:30718` | `admin-customers.png` | Done | table + detail rail |
| `/admin/bao-cao` | `47:30895` | `admin-reports.png` | Done | KPIs, chart, product table |
| `/admin/cai-dat` | `47:31094` | `admin-settings.png` | Done | 2-col settings + rail |
| Secondary admin pages | (no frames) | admin shell | Done | h1/radius/red accents normalised |

Screenshots of the implemented state are in [`shots/current/`](./shots/current).

## 3. Global design system applied

`client/src/index.css` carries the Figma light palette:

| Token | Value |
|---|---|
| Background | `#FFFFFF` |
| Foreground / ink | `#111827` |
| Primary | `#DC2626` |
| Primary dark (hover) | `#B91C1C` |
| Surface / muted | `#F3F4F6` |
| Border | `#E5E7EB` |
| Footer | `#111827` |
| Admin main background | `#FFFFFF` |

Typography: **Be Vietnam Pro** globally (Figma lists Inter; the project font is kept — open
difference). Container standard: shop/account `mx-auto max-w-[1520px] px-4 sm:px-6 lg:px-10`;
focused pages (checkout, success, contact, news, news detail, legal) `max-w-[1240px]`.
Admin shell: 260px white sidebar, 64px topbar, red active row `#DC2626` on `#FEF2F2`.

## 4. Routes added or changed (design-driven, no backend change)

| Route | Reason |
|---|---|
| `/admin/bao-cao` | Figma "Báo cáo" frame; built only from existing `statsApi` + Excel export |
| `/chinh-sach-rieng-tu`, `/dieu-khoan-dich-vu` | Register consent links |
| `/tai-khoan/mat-khau` | Kept as its own page (Figma merges it into Account; route split preserved) |

## 5. Honest omissions (screen slot exists, no endpoint/data)

- **Dashboard**: trend deltas, targets, printer telemetry, chart toggle, payment-method chips.
- **Reports**: custom from/to range, "Nhóm theo", per-product order counts.
- **Products**: inventory value, bulk actions, SKU, import/export, AR preview.
- **Product edit**: weight, scale, SKU, POD toggle, STL/CAD upload card (image-only uploader).
- **Orders**: cross-page revenue sum, shipping-carrier badges, print/delete actions.
- **Order detail**: status-history log and internal notes (no API fields).
- **Customers**: per-customer order count/spend/history; third KPI uses the real admin-account share.
- **Settings**: store name/language/currency/timezone/description, tab strip, session and
  visibility toggles (no settings keys); right rail shows real account + storefront links.
- **Auth**: "Ghi nhớ đăng nhập" and "Quên mật khẩu?" omitted (no endpoints/routes).
- **Checkout**: pickup and credit-card options omitted (no backend support).
- **Contact**: search box, "Chủ đề", "Mã đơn hàng" fields omitted (no payload fields).
- **News detail**: marketing CTA band removed (frame ends at related articles).
- **Cart page**: the app only has the cart drawer — no `/gio-hang` route exists (known gap,
  not a regression).
- **Forgot / reset password**: frames exist, but no routes or endpoints exist — not invented.
- **Admin demo-data notice**: omitted from the shell (it was a design-content placeholder).

## 6. Verification performed

- `npm.cmd run build` (`tsc -b && vite build`) after every batch — PASS.
- `npm.cmd run lint` (oxlint) — PASS (warnings only, all pre-existing).
- Admin route sweep at 1440px: dashboard, products, product edit, orders (+ drawer),
  customers, reports, settings, categories, custom orders, coupons, reviews, news,
  support, mini-game — 0 console errors, 0 horizontal page overflow.
- Admin mobile sweep at 390px: dashboard, products, product edit, orders, customers,
  reports, settings — 0 console errors, 0 page overflow; tables scroll inside their panel.
- Customer route sweep (previous batches): home, PLP, PDP, wishlist, auth, account,
  orders, checkout, success, contact, news, legal — 0 console errors.
- Network: all product/news images and API calls returned 200; no broken assets.

## 7. Known gaps / open items

1. Figma MCP export quota blocks fresh node reads; remaining differences were resolved
   from the captured bitmaps only.
2. No Figma frame exists for `/admin/danh-muc`, `/admin/custom-orders`,
   `/admin/ma-giam-gia`, `/admin/danh-gia`, `/admin/bai-viet`, `/admin/ho-tro`,
   `/admin/mini-game`; these are aligned to the admin shell (title, radius, red accents)
   rather than pixel-matched.
3. Mobile admin products/orders/customers/reports still use horizontally scrollable tables
   (no mobile frames for these screens; document-level overflow is zero).
4. `/gio-hang` page does not exist; cart is a drawer only (pre-existing product decision).
5. Privacy copy still contains placeholder card-payment wording (content, not layout) —
   left unchanged as out of scope.
6. Demo seeding/order aggregates missing in the API limit some admin KPI sub-lines; honest
   substitutes are used and logged in §5.

## 8. Next steps

1. If Figma quota resets, re-read the mobile frames and tighten the admin secondary pages.
2. Consider a mobile card layout for the admin product/order tables.
3. Keep `PROGRESS.md` and `shots/current/` updated for any further visual changes.
