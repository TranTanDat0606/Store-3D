# Store3D — Current State

> Last updated: 2026-12-04

## Current Project Status

**Stable and working.** Full rebranding to **3D RUBY** completed on branch `dev`. Mecha Premium Dark Industrial identity (Ruby Red `#C8102E`, Obsidian Black `#0B0D12`, Metallic Silver `#E5E7EB`, Accent Red `#E53950`).

## AUTH FEEDBACK + MINI-GAME POLISH (2026-12-03, uncommitted on `redesign/figma-full`)

- **Auth feedback:** `AuthContext.login` emits one success toast (`Đăng nhập thành công! Chào mừng bạn quay trở lại.`) and keeps the login page's inline `Alert` as the only failure surface. `logout` now succeeds on 200 **or 401**, emits one success toast (`Đăng xuất thành công! Hẹn gặp lại bạn.`), and on any other failure shows an error toast, keeps the session and rethrows. Navbar / account / admin call sites swallow that rejection (no navigation, no unhandled promise). `change-password-page` runs logout outside the password `try/catch`, so a failed logout never shows as a password error.
- **Voucher result:** new shared `components/mini-game/reward-result.tsx` (used by fresh results, the already-played view and the opened scratch card) leads with `Chúc mừng! Bạn đã nhận được phần thưởng` → prize (`GIẢM n%` / `GIẢM n₫`) → one code block → `Sao chép mã` (real clipboard write, `Đã sao chép` feedback) → one compact conditions row (expiry, min order, max discount, auto-added to coupon wallet). Duplicate code/medal/score banner removed; score is a muted line. No-luck copy is neutral.
- **Whack-a-mole:** pointer-following DOM hammer (`games/hammer-cursor.tsx`) with `[@media(pointer:fine)]:cursor-none`; 300 ms swing (one at a time), impact ring at the pointer, mole visible 700 ms / spawn 750 ms. Hit is evaluated synchronously on `pointerdown` with an `activeRef` cleared before re-render, so a mole scores at most once and rapid clicks cannot overlap swings; keyboard activation (click `detail === 0`) still works. Scoring (+2/hit) and duration unchanged.
- **Replacement game:** `quick-reaction` is no longer seeded or assignable; the new `treasure-hunt` ("Đào kho báu", 4×4, 5 treasures +10, 3 traps −5, ends on 5/3/timer, `durationSeconds 30`, `targetScore 80`, `maxScore 120`, formula max 110) is seeded instead. `ensureMiniGameCatalogue()` idempotently sets `assignable:false` + `statusNote:'Đã thay bằng Đào kho báu'` on the existing `quick-reaction` document (never deletes it). Its component stays registered so old sessions render; the intro chips list "Đào kho báu". New `public/assets/mini-games/treasure-hunt.svg` + admin illustration map entry.
- **Scratch card:** real canvas coating erased with a continuous round-capped stroke along the pointer path (mouse + touch, pointer capture). The eraser explicitly paints opaque black before `destination-out`; without it the eraser inherited the foil's translucent strokeStyle and only faded the coating (~10% alpha per pass), which made the 60% threshold unreachable — found and fixed during browser verification. A designed prize face sits underneath; coverage is sampled at ≤4 Hz and ≥60% fades the coating and completes once. The modal then renders `RewardResult variant="card"` with the backend-confirmed voucher (no hardcoded value, no API change, no second reward on reload).
- **Server test:** `server/tests/miniGameCatalogue.test.ts` asserts the seed set (treasure-hunt in, quick-reaction out, 6 keys) and the retire `updateOne` (document never deleted).
- **Verification:** server build + `npm test` (127/127), client build + lint, browser auth/voucher/whack/treasure/scratch flows, then commit + push + fast-forward `main` + Production smoke test.

## CHAT OVERLAY + PDP STACKED SECTIONS + COMPACT RELATED (2026-12-04, uncommitted on `redesign/figma-full`)

- **Chat overlay root cause:** `components/chat/chat-panel.tsx` rendered a separate `motion.div fixed inset-0 z-40 bg-background/35` scrim whenever the panel was open (desktop `sm:pointer-events-none`, mobile click-to-close). Removed the scrim entirely. The panel is now a non-modal floating companion: no `aria-modal`, no Tab trap (Tab can leave the panel), page behind stays visible/interactive, Escape closes only while focus is inside the panel, focus-in on open and focus return to the launcher are preserved. Send/scroll/streaming/history logic untouched.
- **PDP content:** `components/product/product-tabs.tsx` no longer renders tabs. Sections are always stacked in the required order: `Mô tả sản phẩm` → `Thông tin sản phẩm` → `Đánh giá (N)`, with `Có thể bạn cũng thích` staying after them in `pages/product-detail-page.tsx`. Spec rows render in a 2-column grid on `sm+`, description is capped to 6 lines until `Xem thêm`, review summary/list/`Xem thêm đánh giá` logic is unchanged. `defaultTab` prop and tab roving-focus logic removed; `?review=<id>` still scrolls + rings the card. Loading skeleton updated to the stacked shape.
- **Compact related news:** `pages/news-detail-page.tsx` now keeps at most 3 related articles (fetch still `GET /api/news?limit=4` then client filter — no source/API change) and renders them as compact cards: mobile horizontal rows (96px thumb, whole card is one tap target), `sm:2`, `md:3` columns with 16:9 thumbnails, 14px titles, 12px excerpts, 10-11px meta; heading 18/20px, section `mt-8`.
- **Verification:** client `tsc --noEmit`, `npm run build`, `npm run lint` (0 errors, pre-existing warnings); server build + `npm test` 128/128; browser at 1440, 768 and 390 CSS px: PDP section order/top values exact, 0 tablists, 3 review cards + `?review` scroll/ring, related 3-up at 1440/768 and horizontal rows at 390, 0 fixed full-viewport overlays while chat open, outside navbar click works with chat open, chat send returned real product lines, autoscroll at bottom, Escape closes and returns focus to launcher.

## ADDRESS FORM 2-FIELD + COMPACT NEWS + GLOBAL MINI-GAME INVITE (2026-12-02, uncommitted on `redesign/figma-full`)

- **Address dialog (`checkout-page.tsx`) is now 2 fields:** `Địa chỉ nhận hàng` (required, trim + min 5 chars) and `Mô tả chi tiết địa chỉ` (optional, max 300). Province/district/ward inputs, the label input and the detached top `<Alert>` are gone; validation renders inline under the field (`#address-line-error`, `aria-invalid` + `aria-describedby`), clears as soon as the value becomes valid, and the whole line is stored in `street` with the note in `detail`.
- **Legacy address rows stay intact:** opening the dialog pre-fills `formatAddress(addr)` (structured parts joined), and saving an unchanged legacy row sends only `{ detail, isDefault }` so `province/district/ward/label` are never flattened by an edit. New rows leave those fields `''`. Profile-address mode shows only the address field (no detail/default). No migration, no deletion.
- **Server contract:** `models/Address.ts` — `province/ward` optional `default: ''`, `district` optional, new `detail` (trim, max 300), `street` required max 500. New `validators/address.ts` (`addressSchema`, `addressUpdateSchema = addressSchema.partial()`); `routes/address.ts` + `addressService.ts` consume it. Live API rejects short/blank street with 400 `Địa chỉ nhận hàng phải có ít nhất 5 ký tự`.
- **News desktop density (`news-section.tsx`):** featured media `aspect-square` → `lg:aspect-[16/9]`, `lg:pb-12`, `lg:mb-5`, `lg:gap-5`, right column `lg:gap-2.5`, rows `lg:p-2.5` / `lg:w-20` thumb / smaller `lg:` type + `lg:line-clamp-1` excerpt. Base/tablet/mobile classes unchanged. Measured at ≥1440 CSS px: section 858→582, featured image 630×630→630×354, rows 171→106 (all 4 equal), 5/5 images loaded, 0 overflow; 1366 → 578/622×350; tablet 834 and mobile 585 keep the square stacked layout.
- **Global mini-game invite:** `GET /api/rewards/pending-plays` (auth) is read-only — `listPendingPlays()` in `rewardService.ts` derives pending plays from `status === 'completed'` + the existing one-session-per-order rule (`isPendingPlay`), never writes. Client `contexts/MiniGameContext.tsx` (mounted in `main-layout.tsx`) polls on auth-ready, tab focus/visibility, navigation (15 s throttle) and every 60 s while visible; `MiniGameInviteDialog` offers `Chơi ngay` / `Chơi sau` / close; `MiniGameModal` gained `autoStart` and dispatches `minigame:played` when a session completes; navbar shows a gift badge with the count. Both dialogs are lazy chunks.
- **Dedupe / safety:** entitlement is server-derived only (no new collection), polling cannot mint plays, `Chơi sau` stores a per-user `sessionStorage` dismissal (cleared on real logout, never used as entitlement), in-progress sessions do not trigger the invite, auto-open suppressed on `/thanh-toan`, `/dang-nhap`, `/dang-ky` and `/tai-khoan/don-hang/` (order detail keeps its own `Nhận quà`), repeated `POST /game/start` resumes the same session, reward odds/voucher/play-count logic untouched.
- **Verification:** server build clean, `npm test` **126/126 pass** (new `addressValidation.test.ts` 12, `pendingPlays.test.ts` 9 incl. a write-free assertion); client build clean, lint 0 errors (pre-existing warnings only). Browser: address empty/4-char/5-char/long+detail/default/legacy-preserved/profile-mode/edit-detail all pass; news at 1920/1600/1440/1366/834/585; mini-game A–F (fresh-load notify, `Chơi sau` keeps the play + stops nagging, offline reload recovers on the next online load, order-detail already-played message, duplicate start → same session, logged out → 401 + no badge/dialog).

## DESKTOP DENSITY PASS — 100% ≈ PREVIOUS 90% (2026-12-02, uncommitted on `redesign/figma-full`)

- **Goal:** make the desktop/PC UI at 100% browser zoom feel like the old 90%-zoom view, without `zoom`/`transform: scale`, without touching tablet/mobile, business logic, assets, colours or fonts.
- **Shared container:** `max-w-[1520px]` and `max-w-[1440px]` → `max-w-[1360px]` across 13 files (all home sections, navbar ×2, footer, account layout, auth shell/register, PLP, PDP). 0 old containers remain. Only binds at viewports > ~1440.
- **Desktop-only sizing (all `lg:`/`xl:` scoped so <1024 stays byte-identical):** navbar 69→63px, logo 42→38px, nav link 15→14px, search 330→300px / h-10→h-9; hero min-h 340→310, h1 44→40px; section H2 30→27px, section `lg:mb` 28→24px, `lg:pb` 64→56px, `lg:gap` 24→20px; featured news title 23→21px, row thumb 128→112px, row title 15→14px; contact band `lg:px/py` 56/48→48/40, heading 32→29px; footer `lg:pt` 56→48px, bottom bar `lg:mt/pt` 40/20→32/16px; default product card `lg:p` 20→16px, title 18→17px, meta 13→12px, price 24→21px, CTA h-12→h-10; tile card `lg:p` 14→12px; PLP `lg:py` 40→36px, h1 34→31px, search/submit h-12→h-11, sidebar 240→220px, `lg:gap` 32→28px; PDP h1 30→27px, price 28→25px, description 14→13px, CTA h-12→h-11, `lg:gap` 32→28px; auth poster column 606→560px (aspect kept 0.739→0.737), `lg:gap` 48→40px; login/register h1 34→31px; admin aside 260→248px, header 72→64px (`lg` only).
- **Measured before → after at 1920/1600 (identical):** container 1520→1360, header 70→64, logo 40→38, nav 15→14px, H2 30→27px, card 342×563→305×503, card title 18→17px, price 24→21px, featured news img 708→628, footer 297→277, docH 4948→4491. These match the physical size of the old 90%-zoom render (container 1368, card ~308, card height ~507).
- **Verification:** client `npm run build` clean; `npm run lint` 0 errors (pre-existing warnings only); server `npm run build` clean; `npm test` **106/106 pass**. Browser at exact CSS viewports 1920×1080 / 1600×900 / 1440×900 / 1366×768 on home, PLP, PDP, news, contact, login, register and `/admin` + `/admin/san-pham` + `/admin/don-hang`: 0 horizontal overflow, 0 elements past the viewport, 0 broken images, only the expected anonymous `401 /auth/me`. Tablet 834 and mobile 585: header 70, logo 36, H2 24px, card title 18px, price 24px, CTA 32px, PLP h1 34/28px, search 48px — unchanged from the pre-pass values.

## CONTACT PAGE + SUPPORT INBOX + HOME ORDER (2026-11-30, uncommitted on `redesign/figma-full`)

- **Mini-game test play fixed end-to-end.** Root cause: legacy unique index `user_1_order_1` had no `partialFilterExpression` (the schema used the unsupported `$ne` filter), so a second order-less admin test session collided (E11000 → HTTP 409). `models/GameSession.ts` now uses `partialFilterExpression: { order: { $type: 'objectId' } }`; `migrateGameSessionIndexes()` (replaces `dropLegacyGameSessionTtlIndex`) drops the legacy TTL + plain unique indexes at boot and re-creates the declared ones. `POST /api/rewards/game/test-start` accepts optional `{ gameKey }` (`testStartGameSchema`) for explicit preview of a single game (including disabled/locked), retires the prior live test session, and always creates an order-less session (`rewardSkipped: 'test-play'`) — never mints a voucher or claims tier stock.
- **Six local illustrations:** `client/public/assets/mini-games/{lucky-wheel,scratch-card,memory-match,whack-a-mole,catch-gifts,quick-reaction}.svg` (16:9, dark navy + brand red/gold), mapped in `admin/mini-game-page.tsx` with `/game-thumbnail.svg` fallback; per-card action row is Trạng thái / Cấu hình / Chơi thử, header button = random test play.
- **Contact backend:** `ContactRequest` gained `category` (`ContactCategory` enum: order_support, product, payment, account, voucher, mini_game, feedback, complaint, other) and optional `orderCode`; `phone` is now optional; `subject` is required. `validators/contact.ts` mirrors this (optional phone/orderCode normalise `''` → absent). `POST /api/contact` uses `optionalAuth` so logged-in users link their `userId`. Admin list accepts `category` and search greps fullname/email/subject/phone/orderCode.
- **Contact page (`/lien-he`):** auth prefill (only when fields are empty), category select, optional order code, required subject, optional phone, field-level zod errors, submit state, success/failure feedback.
- **Admin support (`/admin/ho-tro`):** category filter, search hint incl. order code, category + order-code chips in list and detail.
- **Home order:** Banner → Hot Sale (`BestSellersSection`) → Khám phá theo chủ đề (`CategoriesSection`) → Sản phẩm (new `ProductsSection`, real `productApi` + `ProductCard` + loading/empty/error/retry) → Tin tức (`NewsSection`) → Liên hệ (new `ContactSection`, CTA `/lien-he`) → Footer. `HomeIntro` ("Xây dựng thiên hà") removed; desktop nav gained "Liên hệ" after "Tin tức".
- **Verification:** server `npm run build` clean; `npm test` **106/106 pass** (new test-play tests: order-less session, explicit disabled preview, random only active assignable, unknown key 404); client build + lint clean. Runtime: `test-start` random (resume on second call) + explicit `whack-a-mole` → complete returned `rewardSkipped: 'test-play'` and no voucher; guest/auth contact submissions (200, `userId` linked), missing category → 400, admin `category` + `orderCode` filter works; browser (1200px + 390px): all six illustrations naturalWidth 640, per-card test play sent `{"gameKey":"lucky-wheel"}` → 200 and rendered the wheel, contact UI validation + submit → 200/success panel, home section order exact, no horizontal overflow, no console errors, no 404s (only expected guest `/auth/me` 401). Verification rows deleted afterwards.


## CONTACT FORM-FIRST + PRODUCT GRID/CARDS + NAV ACTIVE STATE (2026-12-01, uncommitted on `redesign/figma-full`)

- **Contact page (`/lien-he`) reordered form-first:** prominent "Gửi yêu cầu hỗ trợ" section on the left (~1.4fr), help aside on the right (~0.6fr), quick topics + FAQ moved below. All fields preserved (Họ và tên, Email, SĐT tùy chọn, Danh mục, Mã đơn tùy chọn, Chủ đề, Nội dung); auth prefill/submit/success/toast unchanged.
- **Attachments fully removed from contact form only:** no file input/uploader/drag-drop/validation/state/handlers, no `attachmentIds` in payload; `validators/contact.ts`, `services/contactService.ts` (attachment linking + imports), and `client/src/services/index.ts` submit type updated. Standalone attachment infra + `ContactRequest.attachments` field retained for historical rows/other features. Replaced the now-false "file formats" FAQ with a mini-game voucher FAQ; removed the "Gửi kèm tệp" claim from home `ContactSection`.
- **Product cards (`product-card.tsx`, both `default` and `tile`):** square full-bleed media (`aspect-square`, `bg-[#F4F5F7]`), `object-cover` with runtime fit detection (natural ratio 0.85–1.18 → `cover`, else `contain` on same neutral surface), hover `scale-[1.04]` (non-shifting), compact tile typography/price/original price/button, `flex-wrap` bottom row. Root cause of white side bands: old tile `aspect-[10/7]` + `object-contain` + white bg on 600×600 square images.
- **PLP grid (`product-list-page.tsx`):** `grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 xl:gap-5 2xl:grid-cols-5`, page size 20, skeleton count 10; `product-card-skeleton.tsx` matches square layout.
- **Navbar active state (desktop + mobile):** Hot Sale active only on `/san-pham?sort=best-selling`; Sản phẩm active when `sort !== 'best-selling'`; Hot Sale shows normal inactive colour elsewhere. Nav structure/navigation unchanged.
- **Verification:** server build clean; `npm test` **106/106 pass**; client build clean; lint 0 errors (pre-existing warnings only). Browser: contact 1440 form top 264px / FAQ 1170px / form 790 vs aside 338, 0 file inputs, submit 200 with payload keys exactly `fullname,email,phone,category,orderCode,subject,message`, success panel; contact 390 no overflow; PLP 1920 → 5 cols (216×216 images, 600×600 natural, `cover`), 1440 → 4 cols (12 imgs, 0 broken), 834 → 3 cols, 390 → 2 cols (164×164), no card/page overflow; home 11 cards square `cover`, no overflow; nav verified home/PLP/Hot-Sale (only current route active); 0 console errors. Verification contact row (`ORD-UI-CONTACT-31`), screenshots and test artifacts deleted.

## MINI-GAME REWARD SYSTEM (2026-11-27, COMPLETE — uncommitted on `redesign/figma-full`)

Design: `docs/superpowers/specs/2026-11-25-mini-games-design.md`. One completed order = at most one play; the server assigns a random active game and decides the reward.

- **Six games** (`client/src/components/mini-game/games/`, key → component in `registry.ts`):
  - `lucky-wheel` Vòng quay may mắn — spin once; score from where the wheel lands (target 80/200).
  - `scratch-card` Thẻ cào bí mật — scratch ≥60% of the canvas; score from scratched area/time.
  - `memory-match` Ghép cặp ghi nhớ — 16 cards, 8 pairs, 90s; +10 per pair, penalty per wrong pair.
  - `whack-a-mole` Đập chuột — 30s; +points per hit, misses reduce score.
  - `catch-gifts` Hứng quà — move the basket, catch falling gifts; bombs cost points.
  - `quick-reaction` Phản xạ nhanh — tap when the signal turns green; score from reaction time.
- **Server models (reused, not duplicated):** `GameSession` = play record (now permanent: legacy TTL index on `expiresAt` removed, boot-time idempotent drop; unique partial indexes on `order` and `{user, order}`); `UserCoupon` = voucher (added `type` percent|fixed, `minOrder`, `maxDiscount`, `game`, `rewardTier`, `label`). New `MiniGame` (unique `key`, `status` active|disabled|locked, gameplay config `durationSeconds/targetScore/maxScore/instructions`, `statusNote`) and `GameRewardTier` (`{game,key}` unique, `probability`, `type` percent|fixed|none, `value`, `minOrder`, `maxDiscount`, `validDays`, `stock` null=unlimited, `issued`, `active`). Relationships preserved: User→Play 1:N, Game→Play 1:N, Order→Play 1:0..1, Game→Tier 1:N, Tier→Voucher 1:N, User→Voucher 1:N; `orders` untouched (only `order` stored on plays).
- **Reward integrity:** weighted tier draw at session start (`crypto.randomInt`), persisted as `rewardSnapshot` and only revealed after completion — client score never affects the reward. Only active tiers with remaining stock participate; probability mass is renormalised over available tiers. Active tiers must sum to 100 ± 0.01 on save. Stock claimed with one conditional atomic `findOneAndUpdate` (`issued < stock`); lost claim → no voucher. `active → completed` is one atomic transition, so retried completion returns the stored result instead of minting a second voucher. Admin test plays (`order: null`) never mint vouchers (`rewardSkipped: 'test-play'`).
- **Customer API** (`/api/rewards`): `GET /orders/:orderId/game` (eligibility + play state), `POST /game/start {orderId}`, `POST /game/complete {sessionId, score}`, `GET /my-coupons` (unchanged path, richer payload). Eligibility checks: auth, order ownership, status `completed`, not already played, at least one active game.
- **Admin API** (`/api/admin/mini-games`): `GET /` (six games + tiers + derived stats), `PATCH /:key/status {status, note?}`, `PUT /:key/config`, `PUT /:key/rewards {tiers}` (full replace, validated sum). Stats derive from stored plays/vouchers: plays, completed, wins, no-reward, vouchers issued, tier distribution.
- **Customer UI:** `mini-game-modal.tsx` rewritten (intro → assigned game → result; order-state fetch; already-played / expired / not-completed / error states; percent and fixed voucher display). Entry buttons already existed on order-success and account order detail (gate on `completed`). Coupons page shows real value, label, `minOrder`, `maxDiscount`. `useGameSession`, `rewardApi.ts`, new `miniGameApi.ts` hold the client contracts.
- **Admin UI:** `pages/admin/mini-game-page.tsx` rewritten — KPI strip, six game cards with status badges and stats, status dialog (active/disabled/locked + note), gameplay config dialog, reward-tier editor with live probability total and save-blocking validation, admin test play through the real `test-start` endpoint.
- **Verification:** server `npm.cmd run build` clean; `npm.cmd test` **102/102 pass** (incl. new `tests/miniGameReward.test.ts`, 13 tests; rewritten `gameSession.test.ts`). Client `npm.cmd run build` clean, `npm.cmd run lint` 0 errors. Browser (800px desktop + 390px injected iframe): customer played a server-assigned Memory Match and received `REWARD-5D85BF1D` (5%, expiry 11/12/2026) which appeared in the coupons page; reopening showed "Bạn đã dùng lượt chơi…" plus the stored reward and the API returned `eligible:false, reason:"already-played"`; admin page showed 6/6 games with real stats, 100.00% tier total, 105.00% → save disabled when a tier was edited, status toggle persisted, admin test play completed with score and no voucher; mobile layouts had no horizontal overflow; no console errors or failed requests.
- **Known limitation:** admin test plays (`order: null`) count toward the aggregate `plays` / `noReward` statistics but never issue vouchers.
- **Legacy:** MIU-9 Future Run files (`miu9-future-run.tsx`, PixiJS renderer/assets) remain in `client/src/components/mini-game/` but are no longer imported by any route.

## FIGMA LIGHT REDESIGN (2026-11-09, in progress, uncommitted on `redesign/figma-full`)

- **Source:** Figma file `rnXBBXpp04gomTH9VMKsTB` (27 desktop frames, 1440px). The Figma MCP Starter-plan tool-call limit stopped capture after **11 frames**; the other 16 are blocked and those routes keep their existing UI.
- **Design system:** `client/src/index.css` rewritten to the Figma light palette — page `#FFFFFF`, admin page `#F9FAFB`, ink `#111827`, primary `#DC2626`, surface `#F3F4F6`, border `#E5E7EB`, footer `#111827`. Font stays Be Vietnam Pro; `.dark` remains a token-only fallback.
- **Rebuilt to reference:** Home (`/`), Register (`/dang-ky`), News (`/tin-tuc`), Privacy (`/chinh-sach-rieng-tu`), Terms (`/dieu-khoan-dich-vu`), Admin dashboard (`/admin`), Admin products (`/admin/san-pham`), Admin orders + detail drawer (`/admin/don-hang`), Admin customers (`/admin/khach-hang`), and the new Admin reports page (`/admin/bao-cao`, built only from existing `statsApi`).
- **Shared surfaces:** navbar (white 69px, centered nav), footer (dark navy), product card, admin shell (240px white sidebar + 72px topbar), compact `3D` + ruby mark lockup.
- **New routes:** `/admin/bao-cao`, `/chinh-sach-rieng-tu`, `/dieu-khoan-dich-vu`. No backend, contract, auth, cart, checkout or payment logic was changed.
- **Design-driven change:** register form gained a required consent checkbox (frontend zod gate `acceptTerms`).
- **Verification:** client build PASS after each batch; route sweep (12 storefront routes) 0 console errors; home checked at 390/768/1440; admin pages 0 console errors; home network all 200.
- **Known gaps:** 16 Figma frames unread; no mobile/tablet Figma frames (mobile parity cannot be claimed); per-customer order/spend columns omitted (no API); `forgot/reset-password` frames have no route/endpoint and were not invented.
- **Docs:** `docs/figma-redesign/PROGRESS.md`, `figma-inventory.md`, `route-mapping.md`, `reference-inventory.md`; screenshots in `docs/figma-redesign/shots/`.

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
- **Mini-game rewards:** six games (Lucky Wheel, Scratch Card, Memory Match, Whack-a-Mole, Catch the Gifts, Quick Reaction) with one server-assigned play per completed order and probability-based vouchers — see "MINI-GAME REWARD SYSTEM" above. Legacy MIU-9 Future Run files remain in the repo but are no longer imported by any route.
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
- Production deployment (verified 2026-12-01): Vercel project `ruby-3d-store` (team `tran-dats-projects-e88531b9`), GitHub repo `TranTanDat0606/Store-3D`, Production Branch `main`, live at https://ruby-3d-store.vercel.app — serverless API at `/api/*` (`api/server.ts`) with MongoDB connected. Preview deployments are Vercel-Authentication protected; Production is public.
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
