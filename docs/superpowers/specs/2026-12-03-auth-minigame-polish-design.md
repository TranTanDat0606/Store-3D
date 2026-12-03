# Auth feedback + mini-game polish — design

Date: 2026-12-03
Branch: `redesign/figma-full` (HEAD `6ce5214`, equal to `origin/main`)
Status: approved approaches 1A + 2A + 3A; implementation may proceed.

## Intent

Make the customer-facing loop feel finished: sign-in/sign-out give clear feedback,
the voucher result after a mini-game is calm and reward-first, and the three games
that felt weakest (whack-a-mole, scratch card, quick reaction) match the quality of
the rest. Nothing about reward odds, voucher values, order/payment logic, or
Production data changes.

## Goals

1. Login shows exactly one success toast; logout shows exactly one success toast and
   immediately updates navbar/account/mini-game state. Failures never fake success and
   never silently drop the session.
2. The post-game voucher panel leads with the prize, shows the code once, keeps
   expiry/min-order/max-discount, and copies for real.
3. Whack-a-mole uses a hammer that follows the pointer, swings on press, returns on
   release, never double-scores a mole, and is touch-safe.
4. "Phản xạ nhanh" leaves the assignable pool, replaced by "Đào kho báu" (1A), while
   historical sessions/vouchers still resolve.
5. The scratch card erodes a real coating along the pointer path and, once the backend
   confirms, presents the actual voucher value on the opened card (2A).
6. Ship through the existing pipeline: commit, push, fast-forward `main`, verify
   Production.

## Non-goals

- No change to `drawRewardTier`, tier probabilities/values/stock, session TTL, score
  clamping, order/payment code, or the one-play-per-order rule.
- No new notification library, no new reward system, no new database collection.
- No deletion of `quick-reaction` documents, sessions, vouchers or statistics.
- No manual Production data writes and no Production test orders/vouchers. The
  catalogue retire (`quick-reaction.assignable = false`) is an application migration
  that **must** run on every environment, Production included — it changes one
  config flag on a catalogue document, never user data.

## Anti-goals (would count as failure)

- Two toasts (or a toast plus an inline alert) for the same auth action.
- A logout that reports success while the cookie still works, or one that throws an
  unhandled rejection from the navbar.
- A scratch card that shows a hardcoded/illustrative value, or that can be re-scratched
  for a different prize.
- A game that can be scored twice from one mole, or scored by clicking empty space.
- Old `quick-reaction` sessions rendering a blank card or 404.

## Current state (verified)

- Six seeds in `server/src/config/miniGames.ts`; `ensureMiniGameCatalogue()` upserts
  games + default tiers with `$setOnInsert` only, so removing a seed never deletes a
  document and admin edits survive restarts.
- `startGame` draws the tier server-side and stores it on the session; the client only
  learns the voucher at `completeGame`, which also checks stock. Therefore the card
  cannot honestly display the value before the completion call returns.
- `AuthContext.logout()` dispatches `AUTH_LOGOUT` in a `finally`, so a failed API call
  still clears the client session. Sonner is mounted globally (`main.tsx`); only HTTP
  409 is toasted globally, and the login page already renders the server message inline.
- `MemoryMatch` already exists ("Ghép cặp"), so replacing quick reaction with memory
  match would duplicate a game.
- `MiniGameContext` already resets pending plays/invite/dismissal when `userId` changes,
  and clears dismissal keys only on a real logout.
- No audio exists in any mini-game.
- `origin/main` == HEAD, so a fast-forward is available after the commit.

## Approaches

### Replacement game (chosen 1A)

- **A. "Đào kho báu" (chosen):** 4×4 grid, 5 treasures, 3 traps, tap to dig, ~30 s.
  No reflex, one-tap interaction, obvious ending, mobile-friendly.
- B. "Rương may mắn" (pick 1 of 3): rejected — one tap, no play.
- C. "Xếp hình trượt 3×3": rejected — long rounds, awkward on touch.

### Scratch-card reveal (chosen 2A)

- **A. Open-on-threshold (chosen):** the coating erodes along the path; at ≥60 % the
  rest fades out and the round completes; the result screen is rendered as the opened
  card carrying the real voucher. Honest, no API change, no early leak.
- B. Reveal tier name only before completion: rejected — the brief asks for the value.
- C. Expose the drawn tier at session start: rejected — leaks the outcome before
  scratching and can contradict the stock check performed at completion.

### Hammer (chosen 3A)

- **A. DOM hammer + hidden cursor (chosen):** full control of swing/impact/return, no
  128 px cursor limit, touch unaffected.
- B. PNG `cursor:` + CSS animation: rejected — cannot tie the swing to the press, size
  and format limits, nothing on touch.

## Design

### 1. Authentication feedback

`client/src/contexts/AuthContext.tsx`

- `login`: on success `toast.success('Đăng nhập thành công! Chào mừng bạn quay trở lại.')`
  then `AUTH_SUCCESS`. On failure: keep the existing page-level `Alert` as the single
  error surface (no toast), rethrow so the page keeps its retry-email latch.
- `logout`:
  - `await authApi.logout()` success → `AUTH_LOGOUT` + `toast.success('Đăng xuất thành công! Hẹn gặp lại bạn.')`.
  - HTTP 401 → treat as already signed out: `AUTH_LOGOUT` + the same success toast.
  - Any other failure → `toast.error('Đăng xuất thất bại. Vui lòng kiểm tra kết nối và thử lại.')`,
    **keep the current session**, rethrow.
- Call sites (`navbar`, `account-layout`, `admin-layout` ×2, `change-password-page`)
  catch the rejection and skip navigation on failure, so no unhandled promise and no
  half-logged-out UI. In `change-password-page` the logout is moved **outside** the
  password-change `try/catch`, so a failed logout can never surface as a
  "đổi mật khẩu" error after the success toast (the server keeps the JWT valid after a
  password change, so the user simply stays signed in).
- Duplicate prevention: no toast on login failure (inline alert exists); logout has no
  inline surface, so it owns the toast.
- Personal data refresh: existing `userId`-keyed reset in `MiniGameContext` (pending,
  invite, dismissal keys) plus `WishlistContext`'s auth-bound reload cover the
  "old account data must not leak" requirement; verified in tests.

### 2. Voucher result panel

New `client/src/components/mini-game/reward-result.tsx` extracted from the modal, used by
both the fresh result and the `already-played` view.

Order of information (top → bottom):
1. Title `Chúc mừng! Bạn đã nhận được phần thưởng`.
2. Prize line: `GIẢM 10%` / `GIẢM 20.000₫` (from `reward.type` + `reward.value`), tier
   label as a small badge.
3. Code block: `font-mono`, large, high contrast — shown **once**.
4. `Sao chép mã` button with real clipboard write and `Đã sao chép` state (2 s).
5. One compact condition row: expiry, min order (or "đơn tiếp theo"), max discount when
   present, plus one line "Mã đã được thêm vào Kho mã giảm giá của bạn."
6. Actions: primary `Tiếp tục mua sắm` (closes), secondary `Xem mã giảm giá`.

Removed: duplicated code in the heading, the loud score badge (kept as a muted
`Điểm: n` line), medal block, repeated "chúc mừng" lines.
No-luck variant (`result.reward === null`): neutral gift icon, "Chưa trúng lần này —
chúc bạn may mắn ở đơn tiếp theo!", muted reason, same actions.

`variant="card"` prop renders the same content inside a card frame (used by scratch card).

### 3. Whack-a-mole

`client/src/components/mini-game/games/whack-a-mole.tsx`

- Pointer-following hammer (inline SVG component), positioned via CSS transform.
- Board uses `cursor-none` only inside `@media (pointer: fine)`; touch devices keep the
  default and get the same hammer rendered at the tap point.
- Press → swing keyframe (down 120 ms, impact flash, return 160 ms, total ≈ 300 ms).
  A swing already running is not restarted (no overlapping animations).
- Hit is evaluated at `pointerdown` on the cell (immediate, so a tap is never lost);
  impact flash and dust appear at the same moment. `onClick` stays wired as the
  keyboard path (Enter/Space fire a click with `detail === 0`): it runs the same
  function, which is a no-op once `active` has been cleared — so keyboard users still
  score and no mole can be scored twice.
- One mole can score at most once: the hit clears `active` (existing behaviour), and the
  spawn timer cannot reuse the same hole instance.
- Miss (no mole) → dust only, no score, no penalty.
- Timing: mole visible 700 ms, spawn interval 750 ms, swing 300 ms → the swing always
  finishes inside one mole window.
- Scoring unchanged: +2 per hit, duration from `config.durationSeconds`.

### 4. "Đào kho báu" replaces "Phản xạ nhanh"

Server:
- `config/miniGames.ts`: remove the `quick-reaction` seed, add `treasure-hunt`
  (`name: 'Đào kho báu'`, icon `Gem`, order 6, `durationSeconds: 30`,
  `targetScore: 80`, `maxScore: 120`, three instruction lines). `maxScore` is the
  validation ceiling only; the formula below tops out at 110.
- `services/miniGameService.ts`: after the seed loop, idempotently retire the legacy
  game: `MiniGame.updateOne({ key: 'quick-reaction', assignable: true }, { $set: { assignable: false, statusNote: 'Đã thay bằng Đào kho báu' } })`.
  The document stays, so `GameSession.game` and statistics keep resolving.
- No route/controller changes; `startGame` already filters `assignable: true`.

Client:
- `games/treasure-hunt.tsx` (new) + registry entry.
- `quick-reaction` stays in the registry (legacy sessions still render); it is no longer
  reachable because the game is never assigned and it is absent from the intro chips.
- `mini-game-modal.tsx` intro chips: "Phản xạ" → "Đào kho báu".
- `admin/mini-game-page.tsx` illustration map: add `treasure-hunt: '/assets/mini-games/treasure-hunt.svg'`
  (keep the quick-reaction entry for historical rows).
- New asset `client/public/assets/mini-games/treasure-hunt.svg` in the same 640×360
  dark-navy/gold style.

Gameplay (deterministic scoring, no server trust issue — score is cosmetic and clamped):
- 16 cells; 5 treasures (+10 each), 3 traps (−5 each, revealed), 8 empty (0).
- Ends when all 5 treasures are found, 3 traps are hit, or the timer expires.
- Final score = `treasures*10 + min(60, left*2) - traps*5`, clamped to ≥ 0.
- Meta `{ treasures, traps }`; HUD shows `x/5 kho báu`.

### 5. Scratch card

`games/scratch-card.tsx`
- Coating drawn once on a canvas sized to the card; pointer strokes erase with a
  continuous path (`lineTo` + round caps between move events), so the wiped area
  follows the finger/cursor rather than sampling dots.
- Under the coating: a designed prize face (brand card, gift emblem, "PHẦN THƯỞNG
  BÍ MẬT") — it is what the player sees through the cleared regions.
- Coverage measured on a throttled interval (≤4 Hz) by sampling the alpha channel.
- At ≥60 % (or on pointer-up once above the line): fade the remaining coating, show
  "Đang mở thẻ…", and call `onGameEnd` exactly once.
- The modal renders the result through `RewardResult variant="card"`, so the opened card
  shows the real voucher value/code from the backend. Reopening shows `already-played`
  plus the same stored result; no path re-awards anything.

## Compatibility & safety

- `quick-reaction`: seed removed, document kept, `assignable:false`, component kept.
  Historical sessions keep their `game` reference and their voucher snapshot.
- New game gets default tiers via the existing `$setOnInsert` seeding — probabilities
  and values are the unchanged defaults, not new economics.
- No schema migration, no data deletion, no env changes.
- `MINI_GAME_SEEDS` count stays 6, so the "1 trong 6 trò chơi" copy stays true.

## Testing

Server (`npm test`): new `server/tests/miniGameCatalogue.test.ts`
- seeds contain `treasure-hunt` and no longer contain `quick-reaction`;
- `ensureMiniGameCatalogue` retires `quick-reaction` (mocked model call asserted) and
  never deletes it;
- existing 126 tests stay green (no reward-math changes).

Client: no test infrastructure, so browser verification:
- login success toast (once), wrong password (inline error only, no success toast);
- logout success (toast + navbar flips + redirect), logout with `/api` blocked
  (error toast, still signed in), 401 treated as success;
- switch accounts: previous user's pending play/badge disappears;
- voucher panel: copy works (clipboard read-back), single code, expiry/min-order intact;
- whack-a-mole: hit scores once, double-click a mole scores once, empty click scores 0,
  hammer follows/swings, mobile tap works;
- treasure hunt: full clear, trap ending, timer ending;
- scratch card: partial scratch, threshold auto-open, real value equals API result,
  mobile touch, reload shows the same stored voucher;
- one-play-only: repeat start resumes/denies, no second voucher.

Viewports: desktop 1920/1440/1366, tablet 834, mobile 390.

## Rollout

1. Verify `git status`/diff, stage only in-scope files (exclude `review-artifacts/`,
   test data, `.env`, build output).
2. `client` build + lint, `server` build + test.
3. Commit `feat: improve authentication feedback and mini-game experience`.
4. Push `redesign/figma-full`; fast-forward `main` only if `origin/main` is still an
   ancestor (it is today). Abort and report on divergence.
5. Wait for Vercel Production, verify `https://ruby-3d-store.vercel.app` serves the new
   build (new chunk/string present) and smoke-test the key routes.

## Files (expected)

Server: `config/miniGames.ts`, `services/miniGameService.ts`, `tests/miniGameCatalogue.test.ts`
Client: `contexts/AuthContext.tsx`, `components/layout/navbar.tsx`,
`layouts/account-layout.tsx`, `layouts/admin-layout.tsx`,
`pages/account/change-password-page.tsx`,
`components/mini-game/reward-result.tsx` (new), `mini-game-modal.tsx`,
`games/whack-a-mole.tsx`, `games/hammer-cursor.tsx` (new),
`games/treasure-hunt.tsx` (new), `games/scratch-card.tsx`, `games/registry.ts`,
`pages/admin/mini-game-page.tsx`, `public/assets/mini-games/treasure-hunt.svg` (new),
plus `.ai/CURRENT_STATE.md`.
