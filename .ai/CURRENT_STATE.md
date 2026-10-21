# Store3D — Current State

> Last updated: 2026-10-18

## Current Project Status

**Stable and working.** Full rebranding to **3D RUBY** completed on branch `dev`. Mecha Premium Dark Industrial identity (Ruby Red `#C8102E`, Obsidian Black `#0B0D12`, Metallic Silver `#E5E7EB`, Accent Red `#E53950`).

## BRAND REBRANDING — 3D RUBY (2026-10-22, COMPLETE on `dev`)
- **Brand Identity:** 3D RUBY — High-End Mecha & 3D Collectibles (Gundam, Transformer & Precision 3D models).
- **Official Logo Asset:** RUBY Dynamic Slash cleanly extracted from official reference image with transparent background (1x, 2x, 4x Retina PNGs + SVG vector icons).
- **Design System:** Obsidian Black `#0B0D12`, Ruby Red `#C8102E`, Accent Red `#E53950`, Metallic Silver `#E5E7EB`. Gold/Yellow tokens eliminated from branding; business status warnings preserved.
- **Coverage:** Complete synchronization across Storefront (Navbar, Footer, Home, PLP, PDP, Contact, News, Account, Cart Drawer, AI Chat), Admin Dashboard (all 11 management modules), Document titles (`useDocumentTitle`), Favicon, Metadata, and Server Email Templates.
- **Quality Gates:** Client build (`tsc -b && vite build`) 100% clean; Server unit tests **88/88 PASS**; Playwright visual verification across Desktop & Mobile 0px overflow, 0 errors. Report: `review-artifacts/rebranding-3d-ruby/REPORT.md`.


## FULL REBUILD — Backend Trust Track (2026-10-17, COMPLETE on `dev`, demo sync awaiting owner approval)

Plan `docs/superpowers/plans/2026-10-17-backend-trust-track.md` (13 tasks + 3 review-fix subtasks) executed via subagent-driven development; every task implementer + independent review, all APPROVED (Task 10 required one review-fix cycle: idempotent rating refresh).

- **Branch `dev` @ `d59cec9`** (18 track commits `53eb80e..097662b` + 3 refactor commits `2ede062..d59cec9`), 46+3 files; **`origin/dev` pushed = `d59cec9` (fast-forward, owner-approved backup; no force)**; **`demo` untouched (owner approval gate — sync explicitly NOT approved)**.
- **All 15 verified gaps fixed:** GAP-1 public product status (public forced `active`, admin via `optionalAuth` passthrough) · GAP-2 + GAP-14 single `computeDiscount` over all 4 coupon sites + trusted preview (`items` optional → DB-priced `basis:'server-priced'`, legacy `subtotal` = estimate; cap 200.000₫ now at order time) · GAP-3/5 coupon restore shared `executeCouponRelease` + mark-after-validation + failure release · GAP-4 step-tagged compensating rollback (reverse-order, best-effort, original error preserved) · GAP-7/8 atomic `findOneAndUpdate` transition guard (single-winner 409) + conditional quantity increment · GAP-9/10 webhook: production boot-fails without `PAYMENT_WEBHOOK_SECRET`, simulate route unregistered in prod, `canMarkPaid` pending|confirmed only (+ atomic `$in` filter) · GAP-11 `User.active` at login + every `requireAuth` (optionalAuth degrades to anonymous) · GAP-12 news drafts 404 by slug · GAP-13 unified 404/403/409 factories in `AppError.ts` (business rules stay 400) · GAP-15 user deletion cascade (5 collections deleted, Orders kept; idempotent rating refresh) · GAP-6 game sessions validated server-side (ownership/expiry/status/range; documented residual: score client-chosen within verified session).
- **Site settings API:** `GET /api/settings/public` (only configured keys; unconfigured ⇒ `{}`, NO placeholders ever), `PUT /api/settings` admin-only (Zod ≤200); optional `SITE_*` env fallbacks documented in `.env.example`.
- **Tests:** `server npm test` = **83/83 pass** (3 original suites untouched + 12 new files), `npm run build` (tsc) clean; zero new dependencies; AC1–AC10 gate walked.
- **Contract for Plan 2:** plan §Cross-plan contract (coupon `items`/`basis`, authoritative totals, error-code handling, settings §7 socialLinks full-object PUT rule).
- **Known residuals (non-blocking):** webhook signature compare not timing-safe (follow-up); `rewardService`/`paymentService` keep bespoke 403 copy (outside Task 9 file list); reward happy-path coupon creation unpinned by test (pre-existing); `quantity:0` coupon = sold-out in guard vs unlimited in list filter (pre-existing); create-compensation vs admin-cancel race window (narrow, no transactions on standalone Mongo); AppError.ts comment lists wishlist 403 that doesn't exist (comment drift).

## FULL REBUILD — Refactor Debt Track (2026-10-17, COMPLETE on `dev`, review APPROVED)

Owner decision 4 (necessary refactor BEFORE Plan 2 touches orderService). 3 commits `2ede062`, `38eed22`, `d59cec9` — behavior-preserving consolidation only: `restoreStockForItems` single seam (3 sites), `runCouponReleaseActions` single release executor (cancel + compensation), dead product-404 removed, `BANK_TRANSFER_MIN_VND=1000` single-sourced (`config/payment.ts`), `COUPON_EXHAUSTED_MESSAGE` single message across guard + both pre-checks. Tests unchanged: `server/tests/` diff EMPTY, **83/83 green**, tsc clean; independent review walked all 5 items + union exhaustiveness + ordering invariants → **APPROVED**. Out-of-scope (deferred to backend pass 2, own plan+review): splitting `orderService.ts` god-module (564 lines), moving `create()`.

## FULL REBUILD — Plan 2 "Client Foundation & Shell" (2026-10-17→18, **COMPLETE on `dev` — AC1–AC9 all PASS**)

Plan `docs/superpowers/plans/2026-10-17-client-foundation-shell.md` via subagent-driven development. **All 12 tasks landed, each independently reviewed, all APPROVED:** T1 tokens `e1821e8` · T2 logo `fdef731` · T3 color sweep `bc2824e` (+fix `c0884d4`) · T4 dark-only `2d05e69` · T5 navbar `0dbf9c5` · T6 footer+settings `e90cfef` · T7 error mapping `a46cd2c` · T8 404 `25679c6` · T9 admin shell `31cd749` · T10 overlays `4974b09` (+fix `57c4ba1`) · T11 docs `13dfe5b` · T12 Playwright gate `e2c2575` + **AC9-fix `c70a69f`** (frontend-quality-checklist UI-Change profile → 0 Critical / 1 High + 4 Medium in-scope fixed + re-review APPROVED). T3, T10, AC9 each needed one review-fix cycle.

- **T12 gate evidence (owner decision 7):** `review-artifacts/plan2/gate/` — 19 screenshots (home/mobile-menu/footer/404 × desktop 1920 / tablet 834 / mobile 390, admin login+dashboard, PLP, search) + `REPORT.md` (URLs `http://localhost:5173` + `http://localhost:5000`, console ZERO unexpected errors all viewports, network clean except known auth/me 401 pair, footer settings-mandate PASS `data:{}` no placeholders, flows PASS: PLP/search/add-to-cart badge 0→1). PNGs force-added (repo `.gitignore:10 *.png`); earlier plan2 screenshots left untracked.
- **Scope amendments / deviations (logged per task):** T3 sweep extended to ALL of `client/src` incl. elimination of Tailwind `dark:` variants (0 hits); T5 hamburger `xl` vs screen `lg`, category dropdown single-column, "Bán chạy" link dropped (absent from approved screen); T6 hours own row, socials FB/ZL/IG only, no policy routes; T8 "Tư vấn trực tuyến" omitted; T9 decorative widgets deferred to Plan 6; T10 plan wording corrected: **richColors ON** (overlays-spec = type-colored toasts).
- **Known items for Plans 3–6:** 409 double-toast (global mapping + page-level handler — drop page handlers on rebuild); page `<title>` static SPA-wide (add per-page title mechanism); `product-card.tsx` nested-interactive (Link wraps cart/wishlist buttons) + home legacy content (fabricated stats, red Hot Sale, old hero — AO BING on `feat/aobing-hero`) = feature-page scope; floating chat launcher overlaps cart on mobile (pre-existing); `!`-suffix utility classes in shell (~19, cosmetic).
- **PRE-EXISTING backend defect found by gate (NOT Plan 2):** `server/src` has NO static `/uploads` route (uploads → Cloudinary); legacy `server/uploads/*.png` referenced by DB return 404 JSON → Chrome ORB blocks them as images (6 broken images on home). Fix = DB image-path migration or static route restore — owner decision needed (backend pass).
- **Zero new dependencies** throughout (`client/package.json` byte-identical). Series next: **Plan 3 (storefront)** → 4 (auth/checkout) → 5 (content) → 6 (admin).

## FULL REBUILD — Plan 3 "Storefront" (2026-10-18, COMPLETE — AC1–AC9 ALL PASS)

Plan `docs/superpowers/plans/2026-10-18-storefront.md` (+ survey `docs/superpowers/specs/2026-10-18-storefront-survey.md`), subagent-driven: every task implemented + independently reviewed, all APPROVED (T3 needed one fix cycle: 404 strip → true best-sellers + verbatim copy).

- **Commits:** T0 plan/survey `44fce81` · T1 AO BING hero `e599fe0` · T2 home sections `e72f259` · T3 honesty sweep `67a4bb9` (+fix `c1514d5`) · T4 PLP server `7a5941f` (minRating) + client `fd2e6ea` · T5 empty states `04c216d` · T6 PDP `8624b76` · **T6b slug-regression fix `c387a82`** · T7 cart drawer `20b1f4e` · T8 uploads static `8bb3c70` · T9b mobile-overflow/aria/launcher `109d7a7` · T9 docs = this section.
- **Key outcomes:** hero = ~3s cinematic NO scroll-driven (owner directive honored; scroll-scrub from worktree dropped; assets copied file-only from `..\store3d-aobing`, no git merge) · fabricated stats/claims removed client-wide (hero screens' `8K+/3.500+/100%`, `890.000₫`, policies, hotline — all intentionally omitted, comment-logged) · home sections on REAL APIs incl. true `sort=best-selling` (mislabel fixed) · PLP 4/5 filter groups + 6 sorts (group ⑤ no API field → omitted; `Liên quan nhất` no relevance sort → omitted) with URL-truth round-trips · PDP per-screen + sticky mobile bar + honest spec tabs (real fields only) · cart drawer "Tạm tính" estimate per contract §3, zero new math.
- **Bugs found & fixed:** **`slug` REGRESSION from Backend Trust Track `e493241`** (GAP-1 dropped `slug` from filter destructure → every PDP slug returned first product, 404 unreachable) → fixed + 4 regression tests (`productSlug.test.ts`); legacy `/uploads` ORB (6 category images 404-JSON blocked) → additive read-only static route (no DB migration — migration logged as owner alternative); `chat-launcher` broken class `hover:scale-105bottom-6` (missing space) → FAB was parked top-left; 375px document overflow (navbar avatar button) → 0 offenders now.
- **Server suite: 88/88** (84 + minRating + 4 slug), tsc clean. Zero new deps (client byte-identical).
- **T10 Playwright gate (decision 7) + AC9: PASS.** Gate `2685f11` = 30 PNG + `review-artifacts/plan3/gate/REPORT.md`: console 0 unexpected; hero video 200 (autoplay 3 viewports); **ORB proof — all 6 `/uploads/*.png` 200 image/png, 12 rendered 0 broken**; overflow 0×32 cells (375/390/834/1920 × 8 storefront pages); flows PASS (PLP URL round-trip, search, PDP add-to-cart, qty/subtotal, empty state, nonexistent slug 404). AC9 (frontend-quality-checklist UI-Change) = 0 Critical, 2 High in-scope + product-card (earmarked residual) + 6 Medium + 6 Low → all fixed `9580285` (tabs ARIA+roving tabindex, cart focus trap/restore, product-card de-nested, touch targets 44px, `MotionConfig reducedMotion="user"`, chips aria-pressed, tokens, sr-only 404) + h1-regression fix `26772b7` (1 exposed h1/viewport); re-review APPROVED. `cta-band` warranty/shipping copy = verbatim home screens → kept (marketing copy, not settings-backed business data — logged).
- **Known for Plans 4–6:** post-login race (lands `/` not pending `/admin` — GuestOnlyRoute, T10 finding); admin overflow 15px @390 + admin title/desc on mobile + sidebar visible + logo 404 → Plan 6; 409 double-toast (checkout, Plan 4); review WRITE = Plan 4; news corner renders 0 (DB 0 published — Plan 5 wiring proof); admin dashboard widgets = Plan 6; card add-to-cart `h-8` 32px on related cards (pre-existing, minor); per-page `<title>` NOT done in Plan 3 → Plan 4 task; avatar trigger 39×36 sub-44 (pre-existing, cosmetic).
- **Honest deltas vs screens (full list in gate REPORT at T10):** hero quick-spec counters/spec-tag omitted (no data source), flash countdown/sold-bars omitted, PLP grid-density + per-group counts omitted, PDP policy/variant/ETA rows omitted, cart VAT/free-ship/coupon blocks omitted (Plan 4), "Tư vấn trực tuyến" omitted.

## FULL REBUILD — Plan 6 "Admin Portal Rebuild" (2026-10-21, COMPLETE — AC1–AC10 ALL PASS on `dev`)

Plan `docs/superpowers/plans/2026-10-21-admin.md` (+ survey `docs/superpowers/specs/2026-10-21-admin-survey.md`), subagent/autonomous execution with rigorous review & verification per task:

- **Commits:**
  - **T0 plan+survey `11df5db`**
  - **T1 prep & deferred fixes `ab50a15`**: `useDocumentTitle` on all admin pages; 390px 15px horizontal overflow root-caused and fixed; logo & sidebar verified.
  - **T2 dashboard `801a727`**: rebuilt to `admin-dashboard.html` with real stats endpoints only (`/api/admin/stats/{overview,revenue,revenue-period,best-selling,orders-by-status}`); zero fabricated numbers.
  - **T3 products + categories `60d3c88`**: KPI cards, status chips, server query schema search/filters, category CRUD with image upload.
  - **T4 product edit `2587f88`**: basic/classification/price/danger-zone/images sections; Cloudinary multipart upload flow; server validator parity.
  - **T5 orders + order detail `0829b31`**: status tabs + transitions table + timeline + server 409 single-surface toast handling.
  - **T6 coupons + reviews + users `b74c406`**: coupon CRUD with `minOrder`, review moderation + delete confirm dialog, user active toggle & RBAC.
  - **T7 news + support inbox `5be47be`**: news management with draft|published status enum & markdown editor; 2-pane support inbox with real server transition gating, resolution email trigger & honest outcome toasts.
  - **T8 mini-game admin + settings `0ff28c0`**: settings minimal page (`PUT /api/settings` whole-subdoc rule, real-time public sync) + mini-game admin test play; honest disclosure of server hardcoded `REWARD_TIERS`.
  - **T9 docs sync `0123539`**.
  - **T10 Playwright gate**: Full 11 admin screens + 3 storefront regression screens verified across 1920/834/390/375px matrix; 0 unexpected console errors, 0 unexpected network failures; **all 14 screens 0px horizontal overflow**; report committed at `review-artifacts/plan6/gate/REPORT.md`.
- **Contract & Architecture invariants:**
  - Client build 100% clean (zero errors, zero warnings in news/support/settings/mini-game).
  - Server test suite: **88/88 PASS** (zero failures, all 15 security & consistency gaps preserved).
  - Zero new npm dependencies introduced.
  - All honest omissions JSDoc-documented at code sites (no dead UI, no fabricated stats).
- **Plan 6 VERDICT: AC1–AC10 ALL PASS.** Plan 6 is complete. Proceeding to Final Integration Audit for 4 identified UX/Functional items before any branding proposals.

## FULL REBUILD — Plan 5 "News & Contact & AI Chat" (2026-10-21, COMPLETE — AC1–AC10 PASS on `dev`)

Plan `docs/superpowers/plans/2026-10-19-news-contact-chat.md` (+ survey `docs/superpowers/specs/2026-10-19-news-contact-chat-survey.md`), subagent-driven: implement + independent review per task, all APPROVED.

- **Commits:** T0 plan+survey `c3b9a87` · **T1 news list `9b3e9de`** (search/chips/PAGE WIRED — `search`/`category` params real; legacy pagination bug fixed: `updateParams` unconditionally reset page=1 → only on filter/search change; shared-file additive `newsApi.list` type `search?` reported) · **T2 news detail `10ae2a5`** (TOC/markdown/progress byte-equivalent; settings support-card hide proof `supportCard:false`; related ×3 = `GET /news?limit=4` + slug-filter; 4-crumb breadcrumb; share = real sharer URL `noopener` no counts; TOC right per screen) · **T3 contact `e95c87c`** (form = server-contract `{fullname,email,phone,message}` only — subject/dropzone/map OMIT JSDoc'd; validator mirror field-by-field incl. server email max100; FAQ kept 1 platform-neutral item, dropped 24–72h + shipping promises; settings `{}` → info/hours/socials all hidden; fixed live layout bug: form got 1/12 width when settings empty → grid-cols-12 now conditional; **server answers 200 not 201** — success state on 200) · **T4 chat `300e6a8`** (panel 385×585; quick replies = mock-capability-filtered: kept 5 sort/nav chips verified vs `aiChatService.ts` handlers + live curl, dropped 4 gift/order/policy/material chips + rating "5.0(128)"; `useChat` hook untouched C5; a11y dialog+trap(FOCUSABLE_SELECTOR same as cart-drawer)+Escape+focus-return+aria-expanded+role=log; mobile full-width−16px) · **T4b polish `76d708c`** (counter `grid.length`→`news.length` "6/6"; chips role=group+aria-pressed; read-time empty-guard + divergence JSDoc; chat textarea 40→44).
- **Contract touchpoints:** `POST /contact` payload byte-identical (4 keys, network-proven 200); `GET /news` `search`+`category`+paging wired (server `newsService.ts:26-29`, `newsQuerySchema:18`); `POST /ai-chat` mock provider unchanged (real AI = server-side out-of-scope); §5 settings rows ALL hide-on-absent (contact cards/hours/socials, news support card, chat subtitle) — settings `{}` → zero contact literals rendered (grep-proven).
- **Seed:** local `npm run seed` idempotent → 6 published articles (createdAt 2026-10-20T15:50 marker = local-DB identity check for all live tasks); Atlas untouched; all scratch ContactRequests/chat data deleted (reported per task).
- **Known issues / residuals:** form "phản hồi trong vòng 24h làm việc" line KEPT (C2-verbatim from approved screen, not a statistic — flagged for owner, T3 review confirmed) · design news chip labels ≠ server category values (divergence JSDoc'd; chips = server categories per plan) · grid renders ≤8 under hero vs design 6 (limit:9 preserve-mandate) · hero = lead of current page (no featured flag) · chat both header buttons minimize (no destroy semantics — history preserved, legacy behaved same) · scatter: `.env` holds Atlas URI — ALL live tasks must boot API with explicit local `MONGODB_URI` (T2 reviewer accidentally read Atlas read-only; T3+ enforced local) · **for Plan 6:** admin news + admin support screens.
- **T6 Playwright gate `7dc7bb9`:** **131 checks — 129 PASS / 2 FAIL → 1 real defect fixed in T6b `45ce5aa`** (TOC mobile anchor jump: scrollToHeading measured layout while 328px panel open then collapsed → −236px; fix = `setOpen(false)` → rAF → measure collapsed layout; rect.top now exact **100px ×4 runs @390/834/1920**, spy/progress intact). REPORT + 33 PNGs committed; matrix: news list 30/30 (search/category network-cited, counter 6/6, empty state), news detail 30/32 (defect), contact 27/27 (POST body EXACT 4-key 200; 0 POST on errors; FAQ=1), chat 37/37 (Tab-trap 10/10, focus-return, POST ai-chat 200 streaming → product cards, history persists, dropped chips absent), regression 4/4, **overflow 0×17 cells**, touch 7/7 ≥44; console 0 unexpected (0 pageerrors/0 requestfailed/0 5xx; allowed = DevTools + guest auth/me 401 + expected 404 + dev HMR ws); **no Atlas requests**; cleanup = 5 scratch ContactRequests deleted by marker (3 pre-existing untouched).
- **AC9 quality gate (UI Change profile):** **0 Critical / 0 High / 4 Medium / 6 Low** → fix `9c2028f` (7 files) → re-verify APPROVED: chat quick-reply chips → 44px · TOC desktop nav `aria-label` + mobile toggle `aria-expanded`/`aria-controls` · contact headings no-skip both settings states (h1→h2→h2→h3) · progress `aria-hidden` · share/copy `aria-label` + decorative svgs `aria-hidden` · style literals → classes · chat-message span→div invalid-nesting fix · `empty-state` shared +optional `headingLevel` default h3 (9 call sites unchanged; news list h2) · `form.tsx` shared FormMessage `role="alert"` (announces everywhere, 1-line, live-proven). Fresh tsc/build clean; overflow 0; console 0; TOC jump 100px intact.
- **Plan 5 VERDICT: AC1–AC10 PASS.** Next = Plan 6 (Admin: survey → plan → execute → gate → AC9), then final integration audit (owner directive) before any demo proposal — demo sync remains UNAPPROVED.

## FULL REBUILD — Plan 4 "Auth & Checkout & Account & Payment" (2026-10-18, COMPLETE — AC1–AC9 ALL PASS on `dev`)

Plan `docs/superpowers/plans/2026-10-18-auth-checkout.md` (+ survey `docs/superpowers/specs/2026-10-18-auth-checkout-survey.md`), subagent-driven: tasks implemented + independently reviewed against approved Stitch screens, all APPROVED (T4→T4b address-400 fix cycle; T1 included navbar state.from deviation — both adjudicated).

- **Commits:** T0 plan/survey `d79c397` · T1 guards/redirect-owner fix `772c71a` · T2 login/register `b159da1` · T3 per-page titles `fd2b02a` · T4 checkout `5cdd734` (+T4b address dialog fix `80f6177`) · T5 coupon/estimate/409 `b10838c` · T6 QR + order-success `dcd7a8b` · T7 account dashboard/orders/profile `67c1626` · T8 wishlist + my-coupons `a458787` · T9 review form `6c44163` · **T10 mini-game modal `72db900`** (+ T10 docs note `ecdd29a`) · T11b prep-gate fixes `c3b0118` · T11 docs `4f6af48` · **T12 gate `c287fec` (55/55)** · **AC9 fix `65b4820`** (re-verify APPROVED).
- **T10 (mini-game modal) — verified live:** rebuilt `client/src/components/mini-game/mini-game-modal.tsx` to `.stitch/designs/mini-game-modal.html`; logic (`useGameSession` hook, `rewardApi` endpoints) untouched (C5), zero new deps, server untouched. Chest asset extracted to `client/src/assets/mini-game-chest.jpg`. **Tier table ("Bảng phân hạng phần thưởng") intentionally OMITTED + JSDoc-logged:** no endpoint exposes tiers and screen values (5/10/15%, 30-day, `REWARD-5/10/15`) contradict server truth `server/src/config/rewards.ts` (50→5%…100→30%, 14-day expiry, `REWARD-<8hex>`) — rendering them would be client-authored discounts (prohibited). Reward/expiry/code displays = SERVER response only. A11y: `role=dialog`, `aria-modal`, labelledby/describedby, Escape closes + focus returns to "Nhận quà" trigger (`triggerRef` + `onCloseAutoFocus`, cart-drawer T7 pattern). Live round: start 200 → complete 200 `{"score":66,"reward":{"code":"REWARD-BB0636A9","discount":10,"expiresAt":"2026-11-03"}}` (tier 60→10%) → coupon appeared in `/tai-khoan/ma-giam-gia`. tsc + build clean, console 0 errors. Screenshots in `review-artifacts/plan4/` (gitignored). Temp test data (user/orders/session/coupon/orderitems) cleaned from DB.
- **T11b prep-gate fixes `c3b0118`:** order-detail 375 overflow root-caused (API-allowed unbreakable email ≤100 in shipping card inflating grid track — 315px worst-case) → `min-w-0`+`break-words`, **0 offenders @375/390** (all 4 account pages re-audited) · game score denominator `x/100` dropped to `điểm` (server `MAX_GAME_SCORE=200`, >100 reachable, no max exposed — deviation logged) · orphan `reward-coupon-card.tsx` deleted (0 importers).
- **Contract touchpoints now REAL (backend track §Cross-plan):** **§1/§2** coupon preview sends real `items`+`basis` (POST `/api/coupons/apply` top-level; GET eligible URL-encoded — shapes byte-verified vs `validators/coupon.ts`); **§3** order payload byte-identical (no total/discount — 546B/1018B byte-compares), displayed totals = server `subtotalVnd/discountVnd` + grand row screen-verbatim + "Ước tính" badge (contract §2 mandate vs screen "TỔNG CỘNG THANH TOÁN" — logged deviation), final = `order.total`; **§4** 409 single-surface proven (global toast only — checkout/review suppress inline `conflict`; survey's "exhausted=409" WRONG: server = 400 inline); **§5** account support box + contact rows settings hide-on-absent; **§6** preview≡order e2e EXACT (360.000−36.000=324.000 preview = order = success page).
- **Race fixed (T1):** single redirect owner = guards (`GuestOnlyRoute` reads `state.from` string; LoginPage/register self-nav removed) + navbar no-op `setSearchParams` state-clobber fixed (justified deviation, T1-reviewed); 8 guard paths live-verified incl. login-from-`/admin` → `/admin` and checkout prompt round-trip.
- **Known issues / residuals:** seeded `khach@store3d.com/khach123` = 401 (pre-existing credential drift — gate uses fresh registered customer) · `qr-payment` recheck non-404 failure toasts (outside §4's 3 cases, minor) · QR image = pre-existing external `img.vietqr.io` runtime CDN (no fallback — server-built, not new) · checkout `?coupon=` deep-link not wired (screen shows bare `#` — equal/better) · account dashboard "Xem tất cả N đơn hàng" link 16px · dashboard per-status counts client-derived from full `/orders/mine` (hidden >100 orders) · **for Plan 5–6:** news detail T3 edits + chat launcher T3 sweep (Plan 5 surface), admin overflow 15px @390 + admin `<title>`/desc/mobile sidebar/logo → Plan 6.
- **T12 Playwright auth/checkout gate `c287fec`:** **55/55 checks, 0 fail, 0 phase errors** — 63 PNG + `review-artifacts/plan4/gate/REPORT.md` committed; URLs 5173+5000 boot record; console 0 unexpected (55 DevTools noise + allowed 401/404 + PixiJS teardown); network 40×4xx all allowed, 0×429; coupon basis snippet {server-priced, 150000, −15000} (items+basis real, contract §1/§2); QR poll 3 ticks/10.5s + 0 after unmount; QR img 301→200 naturalWidth 490; overflow **0×56** (13 pages × 375/390/834/1920 + game modal ×4); race T1 proof + §6 preview≡order exact + storefront hero 206×4 0 broken (Plan 3 regression guard). Gate customer + all data deleted; servers stopped.
- **AC9 quality gate (UI Change profile):** **0 Critical / 1 High / 3 Medium / 6 Low** → fix commit `65b4820` (11 files) → re-verify APPROVED: nested `<main>` in qr-payment + **news-detail (bonus same-pattern, Plan-5 surface, element-swap only)** → `<section>` (grep: only 2 page-level mains existed; shell owns main) · coupon input accessible name = "Mã ưu đãi / Phiếu quà tặng" (label[for] associated) · order-detail h1×1 · QR status banner `role=status` + ticking countdown `aria-hidden` + sr-only minute-only announcer · order-success shadows → primary token · touch targets @390: qty 44×44, CTA 294×44, Áp dụng 90×44, Dùng 55×44 · 7 heading demotions (classes kept, visual-identical) · sidebar nav `aria-label` · QR slate/sky scan-contrast documented as intentional. Fresh tsc/build clean; server suite 88/88.
- **Plan 4 VERDICT: AC1–AC9 ALL PASS** (gate 55/55 + AC9 fix-reverify APPROVED). Next = Plan 5 (news/contact/AI chat: survey → plan → execute same pattern).

## FULL REBUILD — Design Track v2 "Obsidian Gold" (2026-10-16, GATE 1 v2 APPROVED 2026-10-17)

- **Scope change (owner directive 2026-10-16):** FULL REBUILD of storefront + admin, **dark-only** premium futuristic collectibles, palette **Black/Gold/Blue/White**, new logo, AO BING hero ≈3 s cinematic (NO scroll-driven). This **supersedes** both the "Precision Showroom" light-first delivery below and CANONICAL_CONTEXT §6 (light+dark toggle, Ocean Blue) — `.ai/` docs to be rewritten after design approval. Workflow: workflow-router → **A**; skills used: web-design-director → enhance-prompt → generate-design → manage-design-system.
- **Workflow evidence:** config comparison (nova-cms-test vs store3D) proved no missing config; behavior difference = project AGENTS.md small-task bias + legacy in-flight work. Full-rebuild classified LARGE/ARCHITECTURAL → full workflow.
- **New Stitch project:** `projects/15214270922225987910` (STORE3D-Full-Rebuild) — https://stitch.withgoogle.com/projects/15214270922225987910
- **Design System:** "Obsidian Gold" `assets/16575537908031701223` (DARK only; bg #07090F, gold #EDB84C, blue #3E8BFF, Be Vietnam Pro, round-8) — owner-approved via checkpoint before upload. Source doc `.stitch/DESIGN.md`; index `.stitch/metadata.json`.
- **GATE 1 v2 (2026-10-17) — full route coverage, awaiting owner approval:**
  - **40 screens** (was 18): +22 new covering every storefront route from `client/src/App.tsx` (QR payment, order success, review form, account dashboard/coupons/wishlist/profile, news detail, PLP search+empty states, mobile PDP, 404, overlays spec, mini-game modal, AI chat) and every admin module (categories, coupons, reviews, users, news CRUD, order-detail drawer, mini-game config). Index: `.stitch/metadata.json`.
  - **Business-accuracy pass (2 rounds, 20 `edit_screens` calls):** removed all Visa/Mastercard/MoMo/Napas badges (COD+VietQR only), all VIP/membership language (RBAC CUSTOMER only), all "24/7" → "8:30–21:00", all "SSL 256-bit" claims, all "Napas247"/"MB Bank" references; hotline standardized to placeholder "1900 1234" (real value from config at implementation). Verified by regex scan of all 40 HTMLs (0 visible violations; only HTML comments mention removed terms) + visual QA of 27 screens this pass.
  - **Git audit (read-only, 2026-10-17):** local = `master` (04bcdb2, ahead 2 of origin/master) + `feat/aobing-hero` (7a5a05c, worktree `..\store3d-aobing`, no upstream); remote = origin/master only; no dev/demo/member/* branches exist yet; 1 worktree; 0 stashes/tags; untracked `review-artifacts/`. Target structure (main/dev/demo/member/{khang,thien,dat,khanh}) requires owner-approved ref renames/creations — **no branch ops executed**.
  - **Blocked on owner:** GATE 1 v2 approval (design + coverage). No app code touched; no merge/push/deploy; no git history changes. Superseded pre-edit screens remain on Stitch canvas (no delete API).

## Full Redesign — Stitch Design Delivery (2026-10-16, awaiting Gate 1 owner approval) — SUPERSEDED by track v2 above

- **Status:** Design complete, delivered in Stitch project `projects/7002135967903808175` ("STORE 3D — Precision Showroom · Full Redesign 2026"). **No app source code was modified; nothing merged or deployed.**
- **Direction:** "Precision Showroom" — light-first retail + equal dark theme, Ocean Blue #3B6EE8 primary, Be Vietnam Pro, Vietnamese-only UI, no glassmorphism/neon.
- **Design systems (uploaded as DESIGN.md assets):** Light `5196906f87fc4e7da713b17a6ba68d77` · Dark `881331f832114c5b952f940de32e6abe`.
- **Inventory:** 45 canonical screens — 24 storefront desktop light, 11 admin light, 4 mobile light, 6 dark representative. Includes PLP-filtered, cart drawer, and checkout step-2 states from brief v2.
- **QA:** 3-pass (visual screenshot review + automated HTML-text regex scan of all 45 screens + fix verification). ~30 `edit_screens` fix rounds; final pass = 0 hard-rule violations (no invented hotlines/ISO/SSL/24-7/promo strips/English UI/garbled text).
- **Delivery report (screen-ID table, superseded mapping, demo-data policy, implementation proposal):** `C:\Users\Dat\AppData\Local\Temp\opencode\redesign\DELIVERY-REPORT-GATE1.md` (canonical screen IDs live there — Stitch `list_screens` does not enumerate generated screens).
- **Blocked on owner:** Gate 1 approval (design direction + nav IA + truthfulness policy), W1 security PR merge, decision on WELCOME10 seed coupon.

## Homepage Upgrade — AO BING Hero + Futuristic Light + Dynamic Categories (2026-10-16)

- **Part 1 — IMPLEMENTED & COMMITTED** on branch `feat/aobing-hero` (worktree `..\store3d-aobing`, commit `e16462e`, based on master `1645394`). **Not merged/deployed** — awaiting user review.
  - Scroll-driven hero (`client/src/components/home/aobing-hero.tsx`): CSS sticky pin (section 190svh mobile / 250svh desktop) + framer-motion `useScroll` progress → rAF-coalesced `video.currentTime` scrub (epsilon 1/24s). Scroll down = Gundam separates, up = reassembles, stop = freeze. Progress clamped to [0..1] (framer returns NaN past pin-end — regression guard). CTA "Mua ngay" fades in at progress 0.80–0.93; reduced-motion = static 100svh + immediate CTA; video error = poster fallback. CTA links to real AO BING product if it exists in DB (runtime search), else `/san-pham` — no fabricated product link.
  - Asset: `client/public/assets/video/banner-aobing.mp4` re-encoded (ffmpeg: CRF20, GOP 12, faststart) 11.6MB→4.5MB; seek latency avg 15ms vs 82ms original (measured in-browser). Poster JPEG extracted. Original kept at `client/assets/source/` (not deployed).
  - Old gradient hero + fabricated stats (500+/10K+/4.9) + HeroShowcase removed. Verified: desktop/tablet/mobile, light/dark, reduced-motion, error fallback, network (206 range), console clean. tsc 0 / oxlint 0 / vite build ✓.
  - Local test: server (main tree) `npx tsx src/server.ts` w/ process-scope `MONGODB_URI=mongodb://127.0.0.1:27017/store3d` (Atlas SRV DNS blocked on this network; local mongod seeded, same DB name) + worktree `vite --port 5174`.
- **Part 1.1 — HERO VISUAL & SCROLL FIX (2026-10-16, same branch, new commit on `feat/aobing-hero`):** fixed 5 user-reported issues per NAVBAR-HERO-SPEC:
  - **Root causes:** ① `object-cover` + full-bleed 100svh box put video bottom 65px below fold at scroll 0 + `from-black/70` gradient darkened feet; ② hero `sticky top-0` == navbar `sticky top-0` (z-40) → video pinned UNDER navbar and slid under translucent navbar during first 65px (the "overlap + one-beat jolt"); ③ scrub mapped 100% duration (80%+ frames clip wing tips).
  - **Fix (`aobing-hero.tsx`):** section `-mt-16` (overlay header, must match navbar `h-16`) + box `sticky top-16 h-[calc(100svh−4rem)]` → box pinned at 64px from pixel 0 (boxT=64 constant, no slide-under, progress aligned w/ pin, no dead zone); video `object-contain` in area `min(100vw×9/16, 100svh−152px)`; separate 88px control band (hint/CTA crossfade + cyan progress hairline) — no UI or gradient over video; section heights **160svh mobile / 190svh desktop**; **SCRUB_END=0.65** (frames 50–80% visually compared; 65% = full symmetric spread, feet+tips inside frame), scrub completes at scroll progress 0.93 (dwell→CTA full→unpin); CTA = cyan `#00E5FF`/text `#070A12` glow.
  - **Also fixed:** ④ stale framer-motion inline style — `style={showStaticCta ? undefined : …}` never cleared `opacity:0` → fallback CTA was invisible (pre-existing); now explicit `{opacity:1,y:0,pointerEvents:'auto'}`. ⑤ pre-existing navbar horizontal overflow at ≤390px (`Đăng nhập` text cluster → docW 424>390): container `gap-4→gap-2 sm:gap-4`, login button shows `User` icon <sm / text ≥sm (mobile menu has no login entry — icon kept visible). Navbar edit is responsive-only, ≥sm unchanged.
  - **Verified (Playwright, fresh):** desktop sweep 21 pts (boxT=64 const, vT≥navB−2, ct cap 3.277s=0.65×5.0417, reverse exact 1.736s, sh stable 4498); mobile+tablet 20/20 asserts; 1920/1536/1024/390 scroll-0 full-frame; reduced-motion (relative box, ct frozen, immediate CTA); fallback poster+CTA; idle & scroll-during-load no scrollY drift; no hscroll 390/768/1440; console only pre-existing 401/ORB. tsc 0 / oxlint 0 / vite build 0. Before/after shots: `store3D\.playwright-mcp\aobing\fix\` (before-*, after-*, final-*).
  - **Pre-existing, NOT changed (out of scope):** nav links wrap to 2 lines at 768–1024 (md..lg compression — fixing needs responsive nav redesign); `/api/auth/me` 401 on cold start; `localhost:5000/uploads/*` ERR_BLOCKED_BY_ORB (env MIME/CORS).
- **Parts 2+3 — DESIGN ONLY (round 2, dark-only "Obsidian Lab"; supersedes round-1 screens):** new DS **"Obsidian Cyan"** `a7dc9e137e704198b8593854991c0d0a` (DESIGN.md 4061B via upload instance `2064099079570118311`). Final 6 screens in project `7002135967903808175`:
  - HOME-DESKTOP `6c3cac09b4ee4927b14de24c8f20edcd` (2560×7974) · HOME-TABLET `4a26cfc78b23430f82a61cb63589c1a7` · HOME-MOBILE `2072901430784e5797120f4b76463d92` (780×7700)
  - NAVBAR-HERO-SPEC `c2938dd146d6404e982b03a8b2a89d04` (proposed: navbar 65px in-flow sticky; hero `min(100svh−64px, 100vw×9/16+128px)` object-contain; pin 190svh desktop/160svh mobile; CTA 0.80→0.93; reduced-motion static)
  - CATEGORIES-DISCOVERY+STATES `79e8fe8a439e453499d001b5c49181e5` (6 real categories, auto-fit no cap, skeleton/error/empty)
  - PLP-DARK-FILTERED `90bf95a1aca64e4fb07958b7503e07bf` (URL bar + chips + exact app sort/filter labels + real empty combo)
  - New IA: Navbar→Hero→Danh mục→Nổi bật(8 API)→Ưu đãi(4)→CTA band→Footer; Aurora section + "Bán chạy" duplicate row removed
  - **QA incidents:** flaky in-place edit corrupted old mobile `08f5c537` (replaced by regen `20729014`; first regen `5831806f` had AI photos with burned-in EN UI — discarded); browser 429 on 5 lh3 images recovered 13/13 after cooldown; desktop screenshots blocked (desktop window not visible) — verified via Stitch full-res + numeric browser checks instead
  - Report: `C:\Users\Dat\AppData\Local\Temp\opencode\redesign\DELIVERY-REPORT-HOMEPAGE-DARK.md` (8-item VN delivery, gate stop). Superseded/raff screen IDs listed there for manual deletion (no delete_screen API). Round-1 screens (Home Light `e647…`, `6429…`, Home Dark `dd4ac66f…`, PLP `26bf…`, `020c…`) superseded.

## Implemented Features

### Fully Implemented
- **Product catalog:** List, search, filter by category, sort, pagination, featured products, related products
- **Product detail:** Immersive gallery-first layout with lightbox (double-click zoom, keyboard nav), desktop sticky purchase panel, mobile fixed bottom bar, tabbed content (Mô tả / Thông số / Đánh giá), rating summary bar chart, review cards, related products
- **Shopping cart:** Add/remove/update quantity, persisted to localStorage, cart drawer UI
- **Checkout:** Shipping info form, payment method selection (cash on delivery / bank transfer), coupon application
- **QR payment:** VietQR code generation with countdown timer, bank info display, copy-to-clipboard
- **Order management:** Create order (atomic stock decrement), order history, order detail, cancel order
- **User authentication:** Register, login, logout, profile update, password change (JWT httpOnly cookies)
- **Wishlist:** Add/remove products, move to cart, server-side persistence
- **Review system:** Purchase-gated reviews (must have completed order), CRUD, rating aggregation
- **Admin dashboard:** KPI cards (revenue, orders, products, customers), revenue charts (Recharts)
- **Admin products:** CRUD with Cloudinary image upload, stock management, status toggle
- **Admin categories:** CRUD with product count, deletion protection
- **Admin orders:** List with status filter, status workflow (pending → confirmed → shipping → completed)
- **Admin coupons:** CRUD (percent/fixed), min order, expiry, usage tracking
- **Admin reviews:** List, delete
- **Admin users:** List, role update, activate/deactivate, delete (protects last admin)
- **Admin Excel export:** 4-sheet XLSX (overview, daily revenue, monthly revenue, product sales with stock), excludes cancelled orders
- **News/blog:** Full CRUD (admin), public listing by category, slug-based detail pages
- **Contact form:** Submit, admin list/status/note management
- **Dark/light theme:** Toggle with localStorage persistence, smooth CSS transitions
- **Search with suggestions:** Horizontal scrollable product cards with images
- **Responsive design:** Mobile-first with drawer navigation, responsive grids
- **Image upload:** Cloudinary integration with 5MB limit, memory storage
- **Rate limiting:** Global (300/15min) and auth-specific (20/15min)
- **Error handling:** Central error handler, Vietnamese error messages
- **Database seeding:** Idempotent seed script with sample data
- **Mini-game (MIU-9 Future Run):** Canvas-based endless runner (1280×720, DPR-aware). Kill-only scoring (no distance points). 3-heart lives system with 2s invincibility frames on damage. Player: Pink cyber cat with arm cannon. Enemies: ground robot (+2 pts), bird robot (+4 pts, flies at jump height, fires red laser every 3s), mouse sword robot (+2 pts, charge/dash with "!" warning at 60% screen width). Controls: W/Space=Jump, S=Duck, F=Straight Laser, A/D disabled. Three game phases: idle→running→gameover. Keyboard input via window keydown/keyup with phase guard. Mobile touch controls (Jump/Duck/Fire). Cyberpunk start screen with enemy previews and kill-only scoring guide. HUD with score + hearts display. Game over overlay with score/best. Gemini integration: server endpoint generates game assets (background, road, player, bird-robot, mouse-robot) via @google/genai + Imagen 3. Client-side asset caching with 24h TTL. Canvas-drawn fallbacks when images unavailable. Admin test mode: admins can start unlimited test games without order requirement via /api/rewards/game/test-start. User play limit: 1 play per completed order (enforced server-side via GameSession unique index).
- **AI chat:** Mock provider (ai/test MockLanguageModelV4), per-user/guest localStorage scoping, debounced streaming persistence (500ms), product recommendation cards from markdown, 20-message server limit, MAX_MESSAGES=18 client guard
- **Product Gallery:** Dedup to show 2 unique Unsplash images per product (thumbnail + main image switching)
- **Checkout address (User):** User.address (profile string) used as default shipping address via synthetic entry; inline edit via profile API; __user_address__ sentinel never sent as addressId
- **Checkout address (Admin):** Address model entries with structured province/district/ward/street; existing behavior preserved
- **Profile email:** Editable email input with Zod validation; backend uniqueness check (409 on duplicate); persists after reload
- **Favorites:** Fixed price/button overlap — pb-12 padding when hideAddToCart prop is true
- **Order creation:** Backend validates address ownership when addressId provided; User.address string used directly when no addressId

### Partially Implemented
- **Email/SMTP:** Config exists in env vars but no email sending code is implemented
- **Payment webhook:** Endpoint exists but relies on external webhook configuration

## Chat History Persistence (verified 2026-08-31)

### Guest users
- History scoped by stable guest session ID (`store3d_guest_xxx` stored in localStorage)
- Survives F5/page refresh
- Different browsers get different guest IDs

### Authenticated users
- History scoped by user ID (`store3d_chat_{userId}`)
- User A never sees User B's history
- Login/logout transitions: `storageKeyRef` updates immediately, `chatId` recomputes via `useMemo`

### Streaming persistence
- Debounced save at 500ms during streaming (not every token)
- `beforeunload` handler flushes pending saves
- Cleanup on component unmount
- `onFinish` does immediate final save (overwrites debounced partial)
- `clearChat` cancels pending saves before clearing

### History size
- Client: MAX_MESSAGES = 18 (kept in localStorage)
- Server: max 20 messages validated by Zod schema
- Older messages trimmed from localStorage on save

## AI Token/Tool Optimization Rules (verified 2026-08-31)

All 10 rules verified in `aiChatService.ts`:
1. **Greeting** → direct response, no DB query
2. **Budget request** → parse budget, targeted product query
3. **No matching product** → fallback to nearest-price products
4. **General conversation** → no DB query
5. **Product-specific** → targeted query
6. **No guessing** → uses actual DB data
7. **Context minimization** → only selects name/slug/salePrice/originalPrice/images
8. **No double tool calls** → parseBudget in mutually exclusive branches
9. **Mock mode preserved** → `config.ai.provider === 'mock'`
10. **Security** → no secrets exposed

## Known Bugs / Issues

- **No critical bugs.** Application is stable.
- Hidden demo credentials in `client/README.md` — potential security concern if repo is public
- `store3d.vercel.app` custom domain points to wrong project (needs dashboard fix)
- News page card heights now equalized via flex layout fix
- Address Book page removed — address management consolidated into Checkout inline edit

## Vercel Deployment — Module Format Fix (verified 2026-08-31)

### Root Cause (confirmed from Vercel runtime logs)
`ReferenceError: exports is not defined in ES module scope` at `api/server.js:2:23`.

- Root `package.json` has `"type": "module"` → Node.js treats `.js` files as ESM by default
- `api/tsconfig.json` has `"module": "CommonJS"` → Vercel compiles `api/server.ts` to CJS (`exports` keyword)
- CJS output loaded as ESM by Node.js → `exports is not defined` crash at line 2, before any handler executes

### Fix Applied
1. **`api/package.json`** (created): `{"type": "commonjs"}` — makes Node.js resolve nearest package boundary for `api/server.js` as CJS
2. **`api/tsconfig.json`**: Kept `"module": "CommonJS"` intentionally — CJS ensures `require()` resolves extensionless relative imports to `../server/src/*` files correctly
3. **`server/src/services/aiChatService.ts`**: Changed static `import from 'ai'` / `import from 'ai/test'` to dynamic `await import('ai')` / `await import('ai/test')` — the `ai` package is ESM-only and cannot be `require()`'d from CJS
4. **`server/src/services/productService.ts`**: Replaced `require('mongoose').Types.ObjectId` with `mongoose.Types.ObjectId` (already imported at top)

### Why Not ESM Output
Changing `api/tsconfig.json` to `"module": "ES2022"` produces ESM output, but ESM requires explicit `.js` extensions in relative imports (`from '../server/src/vercel-connect'`). All server source files would need `.js` extensions added to imports. CJS approach avoids this by letting `require()` resolve extensionless paths natively.

### Verified
- Production endpoints all return correct responses (200 for data, 401 for unauthenticated `/api/auth/me`)
- `/api/health` → 200, `/api/auth/me` → 401, `/api/products` → 200, `/api/products/featured` → 200, `/api/categories/all` → 200

## Known Technical Debt

1. **No client-side tests.** Zero test files in `client/`. No vitest/jest configuration
2. **Limited server tests.** Only 3 unit tests (15 test cases total)
3. **No root README.md**
4. **CORS permissive in development** (`*` when `NODE_ENV !== 'production'`)
5. **No request logging** (no morgan)
6. **No API documentation** (no Swagger/OpenAPI)
7. **No CI/CD pipeline**
8. **No environment validation** beyond MONGODB_URI and JWT_SECRET
9. **TypeScript strict mode not enabled** in server
10. **No database migrations** (Mongoose schemaless)

## Database Seed Data

Demo accounts:
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@store3d.com | admin123 |
| Customer | khach@store3d.com | khach123 |
