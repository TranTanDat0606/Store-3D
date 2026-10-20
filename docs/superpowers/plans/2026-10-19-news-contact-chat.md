# Plan 5 — News & Contact & AI Chat (Store3D Full Frontend Rebuild)

Date: 2026-10-19 · Branch: `dev` · Workflow: subagent-driven (implementer → independent review per task)
Survey (binding facts): `docs/superpowers/specs/2026-10-19-news-contact-chat-survey.md`
Spec: `docs/superpowers/specs/2026-10-17-full-rebuild-spec.md` (Plan 5 screens) · Design source: `.stitch/designs/`

## Planner decisions (binding — from survey §6)

1. **News wiring proof = local seed** (`server/src/seed.ts:201-557`, 6 published articles, idempotent, `npm run seed`) — run it on the local gate DB for evidence; seeded content is dev-data, NOT deployed anywhere; empty-state (0 published) must also render correctly (verified before/with seed on a scratch DB state).
2. **Chat stays server-mock** (`POST /ai-chat`, provider default `mock`; real provider = server-side out-of-scope) — rebuild UI to `ai-chat.html` ONLY; existing streaming hook `useChat`/`@ai-sdk/react` logic untouched (C5: hook file not modified).
3. **Quick replies honesty:** render ONLY quick-reply chips whose intent the mock provider can genuinely answer (read `server/src/.../ai-chat` mock service; chips promising order-status/gift/policy answers the mock cannot honor → drop, logged).
4. **Honest omissions (no server backing — do NOT render):** contact subject select + file dropzone (`POST /contact` = `{fullname,email,phone,message}` only), map tabs (external embed), news tags + newsletter block + reactions (no fields), news inline-product card (no backing field). Each omission JSDoc'd at the render site with server citation.
5. **No fabricated statistics:** "Miễn phí 100%", "5.0 (128)" review counts → omit (zero-fabrication mandate; removal needs no owner sign-off).
6. **News search = wire it** (server `GET /news` supports search param; legacy client never sent it).
7. **Related articles:** fetch via real `/news` list (exclude current slug, limit 3) ONLY if server list supports it cleanly; else omit the section (read server paging shape — implementer judges, reports).
8. **FAQ block:** keep only items whose answers are platform-neutral how-to (no unverifiable business-policy promises like shipping/returns timeframes); business-claim items → omit + logged.
9. **Chat a11y:** panel = `role=dialog` + `aria-modal` + focus trap + focus restore to launcher on close (mirror cart-drawer T7 pattern); Escape closes (minimizes); launcher button 44px + `aria-expanded`.
10. **§5 settings rows (binding):** contact info cards, news-detail support card, chat subtitle hours → settings-driven hide-on-absent, zero placeholders.
11. Admin news/admin support screens = **Plan 6** (not this plan).

## Global constraints

Zero new deps · C5 contexts read-only (chat hook = read-only) · C7 `resolveImageUrl` · server UNTOUCHED unless a task explicitly says otherwise (none do) · C2 verbatim VN copy · tokens-only (0 hex/`dark:`) · preserve all existing fetch/payload logic byte-equivalently (restyle discipline, Review Focus #6) · no dead UI (an element with no handler/data = omit + log) · `useDocumentTitle` per page.

## Tasks

### Task 1 — News list page (`news.html` → `news-page.tsx`)
Rebuild to design: header/search (WIRE to server search param)/category chips (`GET /news/categories`, verbatim labels; "Tất cả" reset), featured hero (lead article from real list — presentation slot, real data), article grid (image via C7/`resolveImageUrl` or data-URI seed thumbs — check both render, excerpt, date, category, read-time ONLY if computable from real content e.g. word-count formula is client-derived presentation — judge + report), pagination (server paging shape), CTA band, footer. Empty state (0 published) per design's empty pattern. `useDocumentTitle` "Tin tức". PRESERVE: existing fetch logic + params extended with search (additive), navigation targets.

### Task 2 — News detail page (`news-detail.html` → `news-detail-page.tsx`)
Rebuild to design: reading-progress bar (exists), header (title/author/date — real fields), article body (markdown renderer preserved), sticky TOC (exists — preserve logic), support card (settings §5 hide-on-absent), related ×3 (decision #7), CTA. Omit (decision #4): tags/reactions/newsletter/inline-product. Integrate T3-era fixes already present (main→section AC9, 5-min-read omission stays unless computable). `useDocumentTitle` = article title. PRESERVE: slug fetch, markdown pipeline, TOC generation logic byte-equivalent.

### Task 3 — Contact page (`contact.html` → `contact-page.tsx`)
Rebuild to design: 3 info cards (hotline/email/address + socials — ALL §5 settings hide-on-absent), form = server fields ONLY `{fullname,email,phone,message}` (labels/placeholders/CTA verbatim; client validation mirrors `server/src/validators/contact.ts` — cite), success state after POST 201 (server returns what? read — success copy per design), FAQ (decision #8 filter), hours block (settings). Omit: subject select, file dropzone, map tabs (decision #4). `useDocumentTitle` "Liên hệ". PRESERVE: existing POST payload byte-identical.

### Task 4 — AI chat panel (`ai-chat.html` → chat components)
Rebuild UI to design: launcher (position/size per design, 44px target, `aria-expanded`), panel 385×585 bottom-right (header: AI badge + online dot + minimize), welcome message, message list (user/AI bubbles + existing product-line cards PRESERVED), quick replies (decision #3 filter), input + send, disclaimer (verbatim). a11y per decision #9. Mobile: panel must fit 390 (design mobile treatment — read screen; if unspecified → full-width minus margins). Settings-driven subtitle hours. PRESERVE: `useChat` hook file untouched; message send/history/localStorage logic byte-equivalent; streaming behavior unchanged. `useDocumentTitle` NOT needed (global widget).

### Task 5 — Docs sync
`.ai/CURRENT_STATE.md` Plan 5 section (tasks/SHAs/evidence/deviations/residuals for Plan 6) per the established format.

### Task 6 — Playwright gate (owner decision 7)
Full news/contact/chat matrix × desktop 1920 / tablet 834 / mobile 390 (+375/390 overflow): news list (grid + search + chips + pagination + empty state), news detail (progress/TOC/related/settings-card hide), contact (form POST 201 + validation errors + hide-on-absent rows), chat (open/Escape/focus-return/quick-reply/streaming render/minimize/mobile fit), storefront regression spot (`/`, `/san-pham`), Console/Network 0 unexpected, evidence → `review-artifacts/plan5/gate/REPORT.md` + PNGs, commit evidence-only.

## Acceptance criteria (AC)

- **AC1** Server suite 88/88 (untouched) + client tsc + build clean.
- **AC2** News list matches `news.html` (8 verbatim strings spot-checked) + search/chips/pagination drive REAL server data; 0-published empty state passes; seed wiring proof (6 articles render).
- **AC3** News detail matches `news-detail.html`; markdown + TOC + progress preserved byte-equivalent logic; related = real or honestly omitted; settings support-card hides when absent.
- **AC4** Contact matches `contact.html`; POST payload byte-identical to legacy; validation mirrors server schema; all info rows settings-driven (no hotline literal in code).
- **AC5** Chat panel matches `ai-chat.html`; streaming + history + product cards preserved; quick replies mock-honest; a11y (focus trap/restore/Escape/labels) verified live.
- **AC6** Zero fabricated stats/claims (grep "Miễn phí"/"(128)"/rating-count literals → 0 rendered); all omissions JSDoc'd + logged.
- **AC7** Zero new deps; `-- server` diff empty; tokens-only in changed files.
- **AC8** Overflow 0 @375+390 on news list/detail/contact/chat-open; touch targets ≥44 on new primaries.
- **AC9** Frontend quality checklist (UI Change profile) run on Plan 5 surface; Critical/High fixed before completion.
- **AC10** Playwright gate REPORT: 0 unexpected console/network; all flows cited with URLs + screenshots.
