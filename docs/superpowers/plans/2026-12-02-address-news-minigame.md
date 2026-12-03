# Address Form / News Density / Mini-game Notify — Implementation Plan

> **For agentic workers:** implement task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Simplify the delivery-address form to two fields with correct field-level validation, compact the desktop news section, and notify users site-wide when a completed order grants a mini-game play.

**Architecture:**
- Address: keep the existing `Address` model as the single store. New addresses put the whole address in `street`, add an optional `detail`, and leave the legacy `province`/`district`/`ward` fields empty-but-present. Legacy rows keep their structured fields and are only flattened when the user explicitly rewrites the address text.
- Mini-game: entitlement stays **derived** from `Order.status === 'completed'` plus the existing one-session-per-order rule (no second entitlement store, no duplicated counters). A new read-only endpoint exposes pending plays; the client polls it cheaply and shows a global invite dialog + navbar badge.
- News: desktop-only (`lg:`) density changes; base/tablet/mobile classes untouched.

**Tech Stack:** React 19 + Vite + Tailwind v4, Express + Mongoose + Zod, node:test.

**Spec:** user request (Parts 1–6, 2026-12-02).

## Global Constraints

- No new dependencies. No client test infrastructure (C3).
- Vietnamese UI copy only.
- Do not change reward probabilities, voucher logic, payment logic, order workflow.
- Do not touch Production DB or run destructive migrations.
- Desktop-only shrink for the news section (`lg:` prefixes); tablet/mobile unchanged.
- Do not commit or push.

## Review Focus

- Address: user with no profile phone must get a clear, actionable message, not a cryptic backend error.
- Address: legacy structured rows must render identically and must not lose province/ward when edited without changing the address text.
- Mini-game: polling must never mint sessions or vouchers; a completed play must disappear from the pending list immediately.
- Mini-game: an in-progress (unexpired) session must not trigger the invite popup.
- Mini-game: invite popup must not reappear for the same order in one browser session after "Chơi sau".

---

### Task 1: Address schema + validation (server)

**Files:**
- Modify: `server/src/models/Address.ts`
- Create: `server/src/validators/address.ts`
- Modify: `server/src/routes/address.ts`
- Modify: `server/src/services/addressService.ts`
- Test: `server/tests/addressValidation.test.ts`
- Modify: `server/package.json` (test script list)

**Interfaces:**
- Produces: `addressSchema` (create) and `addressUpdateSchema` (`addressSchema.partial()`), `IAddress.detail?: string`.

- [ ] `Address` model: `province`/`ward` become optional with `default: ''`; add `detail?: string` (`trim`, `maxlength: 300`, `default: ''`). `street` stays required, `maxlength: 500`.
- [ ] `validators/address.ts`: `street` trimmed `min(5, 'Địa chỉ nhận hàng phải có ít nhất 5 ký tự')` `max(500)`; `detail` optional `max(300)`; `province`/`district`/`ward` optional `max(100)`; `recipientName`/`phone` unchanged rules.
- [ ] Route uses the shared validator (same inline-first-error behaviour as today).
- [ ] Service input types gain `detail?: string`.
- [ ] Test: empty street, 4 chars, 5 chars, long Vietnamese text, detail omitted/provided, legacy payload (province+ward, no detail) still valid.
- [ ] `cd server && npm test` passes.

### Task 2: Checkout address dialog → 2 fields

**Files:**
- Modify: `client/src/types/index.ts`
- Modify: `client/src/pages/checkout-page.tsx`

**Interfaces:**
- `Address` / `CreateAddressPayload` gain `detail?: string`.

- [ ] Replace label/street/province/district/ward inputs with: `Địa chỉ nhận hàng` (textarea, required, min 5 after trim) and `Mô tả chi tiết địa chỉ` (textarea, optional).
- [ ] Field-level errors directly under the address field (`aria-invalid`, `aria-describedby`); cleared as soon as the value becomes valid.
- [ ] Submit maps: `street = trimmed address`, `detail = trimmed detail`, `province/district/ward = ''` for new rows; for an edited legacy row whose text is unchanged, send only `{ detail, isDefault }`.
- [ ] Dropdown shows `detail` as a muted second line; selecting/auto-prefilling appends `detail` to the checkout address field so it reaches the order.
- [ ] `recipientName`/`phone` come from the checkout form, falling back to the profile; missing phone → actionable Vietnamese message.
- [ ] Keep `Hủy` / `Lưu địa chỉ` / default checkbox. Profile-address mode keeps working (address only).

### Task 3: News section desktop density

**Files:**
- Modify: `client/src/components/home/news-section.tsx`

- [ ] Featured image: `lg:aspect-[16/9]` (was `aspect-square`), reduced `mt`/title size/excerpt size on `lg:`.
- [ ] Rows: smaller thumbnail (`lg:w-20`), `lg:p-2.5`, `lg:gap-2.5`, tighter typography, `line-clamp-1` excerpt on `lg:`.
- [ ] Tablet/mobile classes unchanged.

### Task 4: Mini-game pending-plays endpoint

**Files:**
- Modify: `server/src/services/rewardService.ts`
- Modify: `server/src/controllers/rewardController.ts`
- Modify: `server/src/routes/reward.ts`
- Test: `server/tests/pendingPlays.test.ts`
- Modify: `server/package.json`

**Interfaces:**
- Produces: `isPendingPlay(session, now): boolean`, `rewardService.listPendingPlays(userId)` → `{ count, plays: [{ orderId, orderCode, total, completedAt }] }`, `GET /api/rewards/pending-plays`.

- [ ] Pure seam: no session → pending; `completed` → not pending; `expired` → pending; `active` → pending only when `expiresAt <= now`.
- [ ] Service queries completed orders + their sessions; read-only (no writes).
- [ ] Route/controller wired behind `requireAuth`.
- [ ] Tests cover all four session shapes + many-orders aggregation.

### Task 5: Global mini-game invite (client)

**Files:**
- Create: `client/src/contexts/MiniGameContext.tsx`
- Create: `client/src/components/mini-game/mini-game-invite-dialog.tsx`
- Modify: `client/src/services/rewardApi.ts`
- Modify: `client/src/components/mini-game/mini-game-modal.tsx` (`autoStart` prop + `minigame:played` event)
- Modify: `client/src/components/layout/navbar.tsx` (gift badge)
- Modify: `client/src/layouts/main-layout.tsx` (provider mount)

- [ ] Provider: fetch on auth-ready, on tab focus/visibility, every 60 s while visible; expose `pending`, `count`, `refresh`, `openFor(orderId)`, `dismiss()`.
- [ ] Invite dialog: title/body/`Chơi ngay`/`Chơi sau`/close, count when > 1, chest image, Ruby styling.
- [ ] `Chơi sau` → sessionStorage dismissal for that user; no repeat in the same session; badge stays.
- [ ] Navbar gift badge with count, visible for authenticated users with pending plays.
- [ ] Suppress the auto-popup on checkout/QR/order-success/auth routes (badge still shows).
- [ ] `minigame:played` event refreshes pending so the popup never reappears for a used play.

### Task 6: Verification

- [ ] `cd client && npm run build`, `npm run lint`
- [ ] `cd server && npm run build`, `npm test`
- [ ] Browser: address form (empty / 4 / 5 / long Vietnamese / no detail / with detail / default / edit / delete / checkout select).
- [ ] Browser: news at 1920/1600/1440/1366/834/585 — no overflow, no broken images.
- [ ] Browser: mini-game scenarios A–F with test data.
- [ ] Update `.ai/CURRENT_STATE.md`.
