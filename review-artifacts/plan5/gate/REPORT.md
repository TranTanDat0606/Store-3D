# Plan 5 T6 — Playwright Gate REPORT: News / Contact / AI-Chat

**Task:** Plan 5 Task 6 (mandated Playwright gate, decision 7) · **Plan:** `docs/superpowers/plans/2026-10-19-news-contact-chat.md` · **Branch:** `dev` · **Run date:** 2026-10-21 · **Runner:** Playwright 1.63.0 (chromium, repo `node_modules`), scripted `.mjs` in temp (outside repo)

**VERDICT: 131 checks — 129 PASS, 2 FAIL.** The 2 FAILs are one real product defect (TocMobile anchor-jump overshoot, tablet + mobile) found by the gate, recorded per gate rule (no source changes). All other matrix cells PASS. AC9 (frontend-quality-checklist) runs separately → PENDING.

---

## 1. Boot + DB-identity proof

| Item | Proof |
|---|---|
| Client | `http://localhost:5173` — HTTP 200 (Vite dev, PID 2536 — pre-existing, NOT started by T6 → left running) |
| API | `http://localhost:5000` (PID 4028 — pre-existing, NOT started by T6 → left running) |
| Local DB identity (not Atlas) | `GET /api/news?limit=9` → **exactly 6 published**, `createdAt` `2026-10-20T15:50:05.158…180Z` = T1 seed marker ✓ |
| §5 hide-on-absent baseline | `GET /api/settings/public` → `data: {}` ✓ |
| No re-seed, no accounts | Seed untouched; pages public — `server/src/routes/ai-chat.ts:9` guest limiter, `server/src/routes/contact.ts:9` unauthenticated POST; `/api/auth/me` → 401 logged-out (expected) |

## 2. Viewports

desktop 1920×1080 · tablet 834×1112 · mobile 390×844 · extra 375×812 (overflow matrix)

## 3. Gate matrix results (check IDs → all ×3 vp unless noted)

### G1 News list `/tin-tuc` — **30/30 PASS**
6 `<article>` (A1) · counter "Hiển thị 6 / 6 bài viết" (A2) · 6 imgs naturalWidth 600 data-URI (A3) · pagination absent, `totalPages=1 → pagination.tsx:31 return null` (A4) · search cites `GET /api/news?page=1&limit=9&search=filament` → 2/2 (A5-A6) · chip cites `…&category=tips` → 2/2 (A7-A8) · "Tất cả" resets → `…limit=9` no params → 6 (A9) · empty state "Không tìm thấy bài viết" on unmatched search (A10).

### G2 News detail `/tin-tuc/in-3d-ung-dung-o-dau` — **30/32 PASS (2 FAIL = DEFECT, §7)**
Hero CTA navigates to seeded slug (B0) · h1+title (B1) · markdown 8 h2 (B2) · progress bar 0%→56-65% on scroll (B3) · TOC present desktop 8 buttons / TocMobile toggle tablet+mobile (B4) · **B5 tablet+mobile FAIL (§7)** · scroll-spy active desktop (B6) · related cites `GET /api/news?limit=4` (B7) · related ×3 excludes current slug, client-filter `news-detail-page.tsx:306-308` (B8) · support card ABSENT, settings `{}` → gate `:520` (B9) · share = real `facebook.com/sharer/sharer.php?u=…` + `rel="noopener noreferrer"` (B10) · `/tin-tuc/khong-ton-tai` → "Không tìm thấy bài viết" (B11).

### G3 Contact `/lien-he` — **27/27 PASS**
Info/hours/socials ABSENT (settings `{}`, hide-on-absent `contact-page.tsx:120-128`) (C1) · exactly 4 labelled fields (C2) · NO select / file input / iframe (C3) · empty submit → 4 inline `p.text-destructive`, **0 POST** (C4) · bad email → 1 error "Email không hợp lệ", **0 POST** (C5) · valid → **POST `/api/contact` 200, body EXACT `{fullname,email,phone,message}`** (C6; server 200 not 201 = `apiResponse.ts:25` default) · success banner `p[role="status"]` "Cảm ơn bạn! STORE 3D đã ghi nhận…" (C7) · sonner toast "Gửi liên hệ thành công" (C8) · FAQ = 1 platform-neutral item (C9).

### G4 Chat (on `/`) — **37/37 PASS**
Launcher 56×56 ≥44 (D1) · panel **385×585** desktop/tablet, **358 = 390−32** mobile (`chat-panel.tsx:228`) (D2) · welcome (D3) · 5 kept chips all visible (D4) · 4 dropped chips (`chat-panel.tsx:85-95`) count 0 (D5) · subtitle "Hỗ trợ tư vấn mô hình 3D" no hours suffix, settings `{}` (D6) · focus→textarea on open (D7) · **Tab trap 10/10 in-panel** all vp (D8) · Escape → minimize + focus returns to launcher + `aria-expanded=false` (D9) · send → **POST `/api/ai-chat` 200** streaming → product cards render (D10-D11) · reload → history persists (localStorage `useChat.ts:33-59`; hook untouched C5) (D12) · panel-open overflow **0 @390 AND @375** (D13). Chat sends capped at 3 (guestAiChatLimiter 15/15min `rateLimit.ts:41` respected).

### G5 Regression spot — **4/4 PASS**
`/` hero logged-out (E1) · `/san-pham` 12 product links (E2) · `/dang-nhap` login form logged-out (E3) · `/` @390 (E4).

### G6 Console / network — **0 unexpected** (see §5)
### G7 Overflow + touch — **1/1 + 17/17 cells 0px** (see §4, §6)

## 4. Overflow matrix — `scrollWidth − clientWidth`

| Page \ vp | 1920 | 834 | 390 | 375 |
|---|---|---|---|---|
| news-list `/tin-tuc` | 0 | 0 | 0 | 0 |
| news-detail `/tin-tuc/:slug` | 0 | 0 | 0 | 0 |
| contact `/lien-he` | 0 | 0 | 0 | 0 |
| chat **panel open** (`/`) | 0 | 0 | 0 | 0 |

**17/17 measured cells = 0px** (incl. D13 dedicated 390+375 panel-open re-measure).

## 5. Console/network audit (allowed-list applied)

Zero `pageerror`, zero `requestfailed`, **zero 5xx**. External hosts contacted: `localhost:5173`, `localhost:5000`, `fonts.googleapis.com`, `fonts.gstatic.com`, `images.unsplash.com` (seeded product thumbnails, Plan 3 seed) — **no Atlas / mongodb+srv requests**.

| Console/network item | Count | Groups | Verdict |
|---|---|---|---|
| React DevTools info banner | 41 | all | ALLOWED (dev info) |
| `GET /api/auth/me` 401 (logged-out probe, no session) | 82 | all | ALLOWED (intentional logged-out 4xx; E3 public-page proof) |
| `GET /api/news/khong-ton-tai` 404 | 6 | news-detail ×3 vp | ALLOWED (expected not-found-route 4xx, B11) |
| Vite HMR WebSocket `ERR_CONNECTION_REFUSED` | 1 | news-detail-tablet | Dev-infra only (`@vite/client` HMR socket hiccup, not app code; no app impact, no retry failure) — noted, not a gate cell |

## 6. Touch targets @390 (7 spots) — **all ≥44**

news search 358×44 · chip "Tất cả" 72×44 · CTA band "Liên hệ ngay" 145×44 · contact submit 308×44 · chat launcher 56×56 · chat textarea 280×44 · chat send 44×44.

## 7. ❌ DEFECT FOUND (recorded, NOT fixed — gate rule): TocMobile anchor jump overshoots by panel height

- **Cells:** B5 tablet (834) + B5 mobile (390) — desktop exact PASS (`rect.top=100`).
- **Symptom:** clicking TOC item "1. Giáo dục" lands the target heading at **`rect.top = −236px`** (scrolled past, hidden above viewport) instead of 100±40. The *nearest* heading to the 100px line ends up 117px (tablet) / 314px (mobile) — a different heading, so the click target is simply missed.
- **Root cause:** `TocMobile` click handler calls `scrollToHeading(h.id)` (computes `y = rect.top + scrollY − HEADER_OFFSET` **while the 328px panel is still open**) and only then `setOpen(false)` collapses the panel above the content → final rest position = `100 − panelHeight` (`news-detail-page.tsx:243-246` + `:105-109`). Measured: open panel 328px, 100−328 = −228 ≈ observed −236.
- **Why desktop passes:** the desktop `aside` TOC never collapses → zero layout shift → exact 100.
- **Reproduced 2×** (dedicated probes + gate re-run with clicked-heading measurement). **Per gate rule: STOP item — no source fix attempted.** Fix direction (for follow-up task): collapse first then scroll (or scroll on `transitionend`/next frame with post-collapse geometry).

## 8. Flows cited (network proven)

- Search: `GET http://localhost:5000/api/news?page=1&limit=9&search=filament` → 2 rows / counter 2/2
- Chip: `GET …/api/news?page=1&limit=9&category=tips` → 2/2 · Reset: `…/limit=9` (no params) → 6
- Related: `GET …/api/news?limit=4` → 4 − current slug = 3 cards
- Contact: `POST …/api/contact` **200 ×3** (one per vp), request body byte-checked `{"fullname","email","phone","message"}` — invalid/empty submits produced **0 POSTs**
- Chat: `POST …/api/ai-chat` **200 ×3** (SSE streaming; mock returns real product lines → cards `chat-message.tsx:29-64`)
- 404: `GET …/api/news/khong-ton-tai` → 404 → UI 404 branch

## 9. Deviations carried from `.ai/CURRENT_STATE.md` Plan 5 (confirmed live, unchanged)

Form "phản hồi trong vòng 24h" line kept (screen-verbatim, flagged) · chip labels ≠ server category values (JSDoc'd) · grid ≤8 under hero (limit:9 preserve-mandate) · hero = lead, no featured flag · chat both header buttons minimize · `.env` holds Atlas URI (this run used the already-running local-marker API; no restart needed) · server answers 200 not 201 (gate asserts 200) · **NEW (this gate): §7 TocMobile overshoot defect.**

## 10. AC status (plan lines 47-56)

| AC | Status |
|---|---|
| AC1 server 88/88 + tsc/build | CARRIED (T1-T4b reviews; T6 made zero source changes — `git diff` empty) |
| AC2 news list + real search/chips/seed | **PASS** |
| AC3 news detail (markdown/TOC/progress/related/settings) | **FAIL** — TOC anchor jump tablet+mobile (§7); all other cells PASS |
| AC4 contact contract/validation/settings | **PASS** |
| AC5 chat (streaming/history/cards/a11y) | **PASS** |
| AC6 zero fabricated claims | **PASS** (dropped chips/claims all absent, D5/C1/B9 evidence) |
| AC7 zero new deps / server untouched | **PASS** (evidence-only commit) |
| AC8 overflow 0 @375+390 + touch ≥44 | **PASS** (17/17 cells; 7/7 touch) |
| AC9 frontend-quality-checklist | **PENDING** — runs as separate task |
| AC10 gate REPORT, 0 unexpected console/network | **PASS** (§5 allowed-list) |

## 11. Screenshot inventory (33 PNGs, this dir)

`news-list-{desktop-1920,tablet-834,mobile-390}.png` · `news-search-filament-desktop.png` · `news-chip-tips-desktop.png` · `news-reset-tat-ca-desktop.png` · `news-empty-search-{desktop,tablet,mobile}.png` · `news-detail-{desktop-1920,tablet-834,mobile-390}.png` · `news-detail-toc-active-desktop.png` · `news-detail-toc-jump-mobile.png` (B5 defect evidence) · `news-detail-404-{desktop,tablet,mobile}.png` · `contact-{desktop-1920,tablet-834,mobile-390}.png` · `contact-validation-errors-desktop.png` · `contact-success-desktop.png` · `chat-open-{desktop-1920,tablet-834,mobile-390,mobile-375}.png` · `chat-products-desktop.png` · `chat-escape-focus-return-desktop.png` · `chat-history-mobile.png` · `regression-{home-desktop,plp-desktop,login-desktop,home-mobile-390}.png`

## 12. Cleanup

- **Scratch ContactRequests:** 5 deleted by marker email `gateplan5t6.20261021@store3d.com` (2 from an interrupted phase run + 3 from the clean rerun) → 0 remaining; 3 pre-existing docs untouched.
- **Chat artifacts:** 3 histories (1 user + 1 assistant msg each) existed only in ephemeral Playwright browser contexts (desktop/tablet/mobile) → destroyed at `browser.close()`; 0 in DB (server stores nothing; client-side localStorage only).
- **Servers:** API :5000 + Vite :5173 were NOT started by T6 → left running (per task rule).
- **Scratch scripts:** runner/probes live in `%TEMP%\opencode\plan5-gate` (outside repo, not committed).
