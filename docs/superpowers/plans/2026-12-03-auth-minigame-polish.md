# Auth feedback + mini-game polish — implementation plan

Date: 2026-12-03
Spec: `docs/superpowers/specs/2026-12-03-auth-minigame-polish-design.md`
Branch: `redesign/figma-full` (HEAD `6ce5214`, equal to `origin/main`)
Execution: implement inline in this session (user chose direct implementation, single commit at the end).

## Goal

Ship five customer-facing polish items on top of the existing mini-game/auth
architecture without touching reward odds, voucher values, stock, session TTL,
score validation, order/payment logic or Production data:

1. One success toast on login, one on logout; failures never fake success and
   never drop a valid session.
2. A calm, reward-first voucher result panel (single code, working copy, kept
   expiry/min-order/max-discount).
3. Whack-a-mole with a pointer-following hammer, synced swing, one score per
   mole, touch-safe.
4. `quick-reaction` retired from assignment and replaced by `treasure-hunt`
   ("Đào kho báu"), with legacy sessions still rendering.
5. Scratch card with a real eroding coating that opens to the backend-confirmed
   voucher value.

## Architecture (unchanged seams)

- **Server owns the outcome.** `startGame` draws the reward tier and stores it
  on `GameSession`; `completeGame` validates the session/score and mints the
  `UserCoupon`. The client only transports score + meta and renders the
  returned reward. No new endpoint, no new collection.
- **Catalogue is data.** `MINI_GAME_SEEDS` + `ensureMiniGameCatalogue()` is an
  idempotent, `$setOnInsert`-only seeder. Retiring a game = flipping
  `assignable` on the existing document; the document and its stats remain.
- **Client registry maps server key → component.** Unknown keys render the
  existing "not supported" fallback; keeping `QuickReaction` registered makes
  old sessions render.
- **Sonner is the only toast system.** Login failure stays an inline `Alert`
  (single error surface); logout has no inline surface so it owns a toast.
- **RewardResult becomes a shared component** used by fresh results, the
  already-played view, and the opened scratch card.

## Tech stack / commands

- Client: React 19 + TS + Vite 8 + Tailwind 4 + sonner. `cmd /c "npm run build"`,
  `cmd /c "npm run lint"` in `client`.
- Server: Express + Mongoose + `tsx --test`. `cmd /c "npm run build"`,
  `cmd /c "npm test"` in `server`.
- `npm` must be invoked through `cmd /c` (PowerShell execution policy).
- No client test runner exists → client verification is browser-based.

## Global constraints

- Do not change: `drawRewardTier`, tier probabilities/values/stock,
  `validateGameCompletion`, session TTL, one-play-per-order, order/payment code.
- Do not delete `quick-reaction` documents, sessions, vouchers or stats.
- Do not add dependencies, env vars, collections or migrations.
- Do not commit `.env`, secrets, `review-artifacts/`, build output or dev test
  data. Preserve prior uncommitted work (address form, desktop density, news,
  global invite, play-now/play-later, order-detail sync).
- Every task ends with the listed verification; do not proceed on a red check.

## Review focus

- **Auth:** exactly one success surface per action; failed logout keeps the
  session; `change-password` never shows a logout failure as a password error.
- **Result panel:** code rendered once; copy writes the real clipboard; expiry,
  min order and max discount all still present; no new voucher minted.
- **Whack-a-mole:** one mole ⇒ at most one score; empty click ⇒ 0; hammer
  animation never overlaps; drag/swipe on touch does not multi-score.
- **Treasure hunt:** ends on 5 treasures / 3 traps / timer; final score within
  `maxScore`; legacy quick-reaction session still renders.
- **Scratch card:** coating erodes along the pointer path; threshold auto-opens
  exactly once; displayed value equals `result.reward`; reload shows stored
  result; no second reward.

---

## Task 1 — Auth toasts and failure semantics

**Files**
- `client/src/contexts/AuthContext.tsx`

**Interfaces (after change)**
```ts
login(data: LoginPayload): Promise<void>   // success: toast + AUTH_SUCCESS; failure: AUTH_ERROR + rethrow, no toast
logout(): Promise<void>                     // success|401: AUTH_LOGOUT + success toast
                                            // other failure: error toast, state unchanged, rethrow
```

**Steps**
1. Import `toast` from `sonner` and `axios`; keep `getErrorMessage` unused here
   (the fixed logout message is used).
2. In `login` success branch: `toast.success('Đăng nhập thành công! Chào mừng bạn quay trở lại.')`
   immediately before/after `dispatch({ type: 'AUTH_SUCCESS', payload: user })`.
   Do not toast on failure.
3. Replace `logout`:
```ts
const logout = useCallback(async () => {
  try {
    await authApi.logout()
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    if (status !== 401) {
      toast.error('Đăng xuất thất bại. Vui lòng kiểm tra kết nối và thử lại.')
      throw error
    }
  }
  dispatch({ type: 'AUTH_LOGOUT' })
  toast.success('Đăng xuất thành công! Hẹn gặp lại bạn.')
}, [])
```
4. Keep `AUTH_SUCCESS`/`AUTH_LOGOUT` reducer unchanged; `MiniGameContext` and
   `WishlistContext` already react to the `user` change.

**Verify**
- `cmd /c "npm run build"` in `client` (TypeScript accepts the new branch).

---

## Task 2 — Auth call sites stop on failure

**Files**
- `client/src/components/layout/navbar.tsx`
- `client/src/layouts/account-layout.tsx`
- `client/src/layouts/admin-layout.tsx` (two handlers)
- `client/src/pages/account/change-password-page.tsx`

**Steps**
1. Navbar: wrap in try/catch; on error return early (no navigation, no unhandled
   rejection), success navigates `/`.
2. Account layout: add `useNavigate` to the existing `react-router-dom` import
   (`Link, NavLink, Outlet, useLocation`), get `const navigate = useNavigate()`,
   and replace `onClick={() => void logout()}` with a handler that
   `try { await logout() } catch { /* toast already shown */ }` and, on success,
   `navigate('/')`.
3. Admin layout `SidebarBody.handleLogout` and `AdminLayout.handleLogout`: add
   `try { await logout(); navigate('/') } catch { /* toast shown by context */ }`.
   Admin handlers do **not** navigate on failure.
4. `change-password-page.tsx`: move `await logout()` **outside** the password
   `try/catch`, after `form.reset()` and the success toast:
```ts
try {
  await authApi.updatePassword({ currentPassword, newPassword }) // existing call
  form.reset()
  toast.success('Đổi mật khẩu thành công')
} catch (err) {
  setError(getErrorMessage(err))
  return
} finally {
  setSubmitting(false)
}
try {
  await logout()
} catch {
  /* logout already toasted; the user stays signed in */
}
```
   (Preserve the existing consent/checkbox behaviour and field names; only the
   call ordering changes.)

**Verify**
- `cmd /c "npm run build"` in `client`.
- `grep` for `logout()` to confirm every call site handles rejection.

---

## Task 3 — Server: replace quick-reaction seed with treasure-hunt + retire step

**Files**
- `server/src/config/miniGames.ts`
- `server/src/services/miniGameService.ts`

**Interfaces**
```ts
// MINI_GAME_SEEDS now contains exactly six keys:
// lucky-wheel, scratch-card, memory-match, whack-a-mole, catch-gifts, treasure-hunt
```

**Steps**
1. Delete the `quick-reaction` seed object. Add, as the sixth entry:
```ts
{
  key: 'treasure-hunt',
  name: 'Đào kho báu',
  description: 'Đào các ô để tìm kho báu, tránh bẫy và hoàn thành trước khi hết giờ.',
  icon: 'Gem',
  order: 6,
  config: {
    durationSeconds: 30,
    targetScore: 80,
    maxScore: 120,
    instructions: [
      'Chạm vào ô để đào. Có 5 kho báu và 3 bẫy.',
      'Mỗi kho báu +10 điểm, mỗi bẫy −5 điểm.',
      'Đào đủ 5 kho báu hoặc sống sót đến khi hết giờ để nhận thưởng.',
    ],
  },
},
```
   Update the file's top comment ("six assignable mini games") only if wording
   references the replaced game.
2. In `ensureMiniGameCatalogue`, after the `for (const seed ...)` loop, add an
   idempotent retire that runs on every environment (including Production),
   touching only the catalogue flag:
```ts
await MiniGame.updateOne(
  { key: 'quick-reaction', assignable: true },
  { $set: { assignable: false, statusNote: 'Đã thay bằng Đào kho báu' } },
);
```
   Keep the document (no `deleteOne`). Default tiers for `treasure-hunt` are
   seeded by the existing loop (`$setOnInsert`), so reward economics do not
   change.

**Verify**
- `cmd /c "npm run build"` in `server`.

---

## Task 4 — Server test for the catalogue change

**Files**
- `server/tests/miniGameCatalogue.test.ts` (new)
- `server/package.json` (append the test file to the `test` script)

**Test shape**
```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MINI_GAME_SEEDS } from '../src/config/miniGames';
import { MiniGame, GameRewardTier } from '../src/models';

test('seeds expose treasure-hunt and no longer seed quick-reaction', () => {
  const keys = MINI_GAME_SEEDS.map((s) => s.key);
  assert.ok(keys.includes('treasure-hunt'));
  assert.ok(!keys.includes('quick-reaction'));
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(keys.length, 6);
});

test('catalogue boot retires quick-reaction without deleting it', async () => {
  // stub MiniGame.findOneAndUpdate -> fake doc, GameRewardTier.updateOne -> noop,
  // MiniGame.updateOne -> capture args (reuse the zero-dep stubMethod helper
  // pattern from server/tests/miniGameReward.test.ts)
  // assert the retire filter/set and that no deleteOne/deleteMany was called
});
```

**Steps**
1. Use the same `stubMethod` helper pattern as `miniGameReward.test.ts`.
2. Call `ensureMiniGameCatalogue()`; assert the `MiniGame.updateOne` call equals
   `{ key: 'quick-reaction', assignable: true }` +
   `$set: { assignable: false, statusNote: 'Đã thay bằng Đào kho báu' }`.
3. Assert `MiniGame.deleteOne`/`deleteMany` were never used (stub them to throw if
   called).
4. Restore all stubs in `finally`.
5. Append `tests/miniGameCatalogue.test.ts` to the server `test` script.

**Verify**
- `cmd /c "npm test"` in `server` — new tests plus the existing 126 pass.

---

## Task 5 — `RewardResult` shared component

**Files**
- `client/src/components/mini-game/reward-result.tsx` (new)
- `client/src/components/mini-game/mini-game-modal.tsx` (remove inline version)

**Interfaces**
```ts
export interface RewardResultProps {
  reward: GameReward
  score?: number
  /** Card frame used by the scratch card's opened state. */
  variant?: 'plain' | 'card'
  /** Optional action row; the modal supplies its own footer buttons. */
  className?: string
}
export function RewardResult(props: RewardResultProps): JSX.Element
```

**Layout (top → bottom)**
1. Title: `Chúc mừng! Bạn đã nhận được phần thưởng` (exact string).
2. Prize line: `GIẢM {value}%` or `GIẢM {formatCurrency(value)}` (large,
   `text-primary`); tier label as a small muted badge when present.
3. Code: **one** monospace block, high contrast, `tracking-[0.2em]`, selectable.
4. `Sao chép mã` button: `navigator.clipboard.writeText(reward.code)`, flips to
   `Đã sao chép` for 2 s; on failure keep the code selectable (no fake success).
5. Conditions row (single compact block): `Hạn dùng: {formatDate(expiresAt)}`,
   `Đơn tối thiểu {formatCurrency(minOrder)}` or `Áp dụng cho đơn hàng tiếp
   theo`, and `Tối đa {formatCurrency(maxDiscount)}` when non-null. Plus one line
   `Mã đã được thêm vào Kho mã giảm giá của bạn.`
6. Muted `Điểm: {score}` line only when `score` is provided.

**Remove from the old inline component:** duplicated code in the heading, the
"ĐÃ ĐẠT ĐƯỢC" banner, medal block, repeated congratulation lines.

`variant="card"` adds the rounded card frame + subtle brand gradient used by the
scratch card; content is otherwise identical.

**Verify**
- Component type-checks; `grep` confirms `reward.code` appears once per rendered
  result in the new file.

---

## Task 6 — Wire the modal to the new result panel

**Files**
- `client/src/components/mini-game/mini-game-modal.tsx`

**Steps**
1. Import `RewardResult` and delete the local `RewardResult` function plus now
   unused imports (`Copy`, `Medal`, maybe `Check` still used elsewhere).
2. Fresh result branch: render `<RewardResult reward={result.reward} score={result.score} variant={assignedGame?.key === 'scratch-card' ? 'card' : 'plain'} />`.
3. Already-played branch: same component with `variant="plain"` (scratch-card
   history does not need the card frame).
4. No-luck branch (`result.reward === null`): neutral `Gift` icon, heading
   `Chưa trúng lần này`, message `Chúc bạn may mắn ở đơn hàng tiếp theo!`, the
   `SKIP_MESSAGES` reason as muted text, muted score line. Keep `Đóng` and, when
   eligible, the existing retry action.
5. Intro chips: replace `Phản xạ` with `Đào kho báu`.
6. Completing loader copy: when the assigned game is `scratch-card`, show
   `Đang mở thẻ…`; otherwise keep `Đang xác nhận kết quả...`.
7. Keep the footer actions as-is (`Về đơn hàng`/`Đóng` + `Xem mã giảm giá`).
   Do not add a second copy button in the footer.

**Verify**
- `cmd /c "npm run build"` in `client`.
- Browser: play a game → result shows one code, one copy button, expiry/min
  order; copy pastes correctly.

---

## Task 7 — Whack-a-mole hammer + synced swing

**Files**
- `client/src/components/mini-game/games/hammer-cursor.tsx` (new)
- `client/src/components/mini-game/games/whack-a-mole.tsx`

**Interfaces**
```ts
interface HammerCursorProps {
  x: number; y: number            // board-relative px
  visible: boolean
  swinging: boolean
}
export function HammerCursor(props: HammerCursorProps): JSX.Element
```

**Steps**
1. `HammerCursor`: absolutely positioned inline SVG hammer at `(x, y)`,
   `pointer-events-none`, `translate(-12%, -90%)`, transform-origin near the
   handle. Rest rotation `-20deg`; `swinging` → `rotate(35deg) translateY(6px)`
   with `transition-transform duration-150 ease-out`. Include a small impact
   ring rendered by the parent (not here) so it can sit at the mole.
2. Whack-a-mole state/refs:
   - `boardRef`, `pointer` `{x,y}|null`, `swinging` boolean, `swingUntil` ref
     (avoid overlapping animations), `impact` `{hole,x,y,hit,id}|null`,
     `leftRef` kept in sync with the countdown.
   - Spawn interval `750ms`, visible `700ms` (design timing).
3. Board handlers:
   - `onPointerMove` (only when `pointerType === 'mouse' | 'pen'`): compute
     board-relative coords, set `pointer`, `visible=true`.
   - `onPointerLeave`: `visible=false`.
   - `onPointerDown` on a cell: compute coords, `setPointer`, `visible=true`,
     trigger `swing()` (start only if `Date.now() > swingUntil`; set
     `swingUntil = now + 300`, `setSwinging(true)`, `setTimeout(...,300)`), then
     `whack(hole, coords)`.
   - `onClick` on the cell (keyboard path, `detail === 0`): call `whack(hole)`
     with the cell centre; this is the only path for Enter/Space and is a no-op
     once the mole was cleared.
4. `whack(hole, at)`: if `finished` or `hole !== active` → show miss dust only
   (no score); else `setActive(null)`, `scoreRef += 2`, `hitsRef += 1`,
   `impact = { hole, ...at, hit: true }`, auto-clear after 320 ms. One mole can
   only be scored once because `active` is cleared immediately.
5. Board: add `select-none touch-none`, `[@media(pointer:fine)]:cursor-none`,
   `relative`; render `<HammerCursor>`, impact ring/dust (animate-ping), and keep
   the existing holes/mole emoji and per-hit copy.
6. Touch: do **not** hide the system cursor (no cursor on touch anyway); hammer
   appears at the tap point and hides ~350 ms after `pointerup`.

**Verify**
- `cmd /c "npm run build"`.
- Browser desktop: hammer follows pointer, swings on press, returns; hit adds 2,
  empty click adds 0, rapid double-click on one mole adds 2 once.
- Browser mobile emulation: tap works; no stuck cursor.

---

## Task 8 — "Đào kho báu" game, registry, asset, admin map

**Files**
- `client/src/components/mini-game/games/treasure-hunt.tsx` (new)
- `client/src/components/mini-game/games/registry.ts`
- `client/public/assets/mini-games/treasure-hunt.svg` (new)
- `client/src/pages/admin/mini-game-page.tsx`

**Interfaces**
```ts
// same GameComponentProps contract
export function TreasureHunt({ config, onGameEnd }: GameComponentProps): JSX.Element
// registry: 'treasure-hunt': TreasureHunt  (keep 'quick-reaction': QuickReaction)
```

**Game logic**
- 16 cells, fixed at mount: 5 `treasure`, 3 `trap`, 8 `empty`, shuffled.
- Tap a cell → reveal it; ignore already-revealed cells and finished rounds.
- Score: `treasures * 10 - traps * 5` (display); final score adds time bonus
  `min(60, left * 2)` then clamps `>= 0`, so max is `110` ≤ `maxScore 120`.
- End when `treasures === 5` or `traps === 3` or timer hits 0; `finish` is
  guarded by `finishedRef`, calls `onGameEnd(finalScore, { treasures, traps })`.
- HUD: `<GameHud left={left} total={...} score={score} round={`${treasures}/5 kho báu`} />`.
- 4×4 grid, large tap targets (`aspect-square`, `min-h-16`), icons
  `Gem` (treasure) / `TriangleAlert` (trap) / muted dot (empty), revealed cells
  disabled, brief pop transition. Instructions come from the server config.
- No audio.

**Asset**
- `treasure-hunt.svg`: 640×360, dark-navy→charcoal gradient, gold glow, 4×4
  grid motif with a gem and a small trap, `role="img"` +
  `aria-label="Minh họa trò chơi Đào kho báu"`. Match the existing SVG style.

**Admin map**
- Add `'treasure-hunt': '/assets/mini-games/treasure-hunt.svg'`; keep the
  `quick-reaction` entry so historical rows still show an image.

**Verify**
- `cmd /c "npm run build"`.
- Browser: play to 5 treasures (ends, score correct), play to 3 traps (ends,
  score ≥ 0), let timer expire (ends).
- Browser: admin → Mini-game shows "Đào kho báu" as assignable and
  "Phản xạ nhanh" no longer assignable with the note.

---

## Task 9 — Scratch card: real coating + opened reward card

**Files**
- `client/src/components/mini-game/games/scratch-card.tsx`

**Steps**
1. Keep the canvas but draw the coating with a richer foil gradient, a grid and
   `CÀO ĐỂ MỞ QUÀ` text (existing approach) — this is the real layer.
2. Replace dot-stamping with a continuous path:
   - `lastPointRef`; on pointer down/move set `lineWidth = 44`, `lineCap/Join =
     'round'`, `globalCompositeOperation = 'destination-out'`, `moveTo(last)` +
     `lineTo(next)` + `stroke()`, update `lastPoint`.
   - On pointer up/leave/cancel reset `drawing` + `lastPoint`.
3. Clamp coordinates to the canvas; `touch-none`; support mouse + touch via
   Pointer Events; `setPointerCapture` on down.
4. Under the coating render a designed prize face: brand card gradient, gift
   emblem, `PHẦN THƯỞNG BÍ MẬT`, `Cào để lộ phần thưởng`. This is what shows
   through cleared areas.
5. Coverage check on a ≤4 Hz interval (and on pointer up): sample alpha; at
   `>= 0.6` call the existing `finish(...)` once. `finish` fades the canvas
   (`opacity-0` 300 ms), sets `revealed` (hides canvas), and keeps score/scoring
   formula unchanged (server still clamps).
6. After `revealed`, show `Đang mở thẻ…` inside the card frame; the modal then
   renders `RewardResult variant="card"` with the backend result. Do not invent
   or hardcode any value in the game component.
7. Reopening an already-played order: the modal's `already-played` branch shows
   the stored result; the canvas never re-arms. No second `onGameEnd` call.

**Verify**
- `cmd /c "npm run build"`.
- Browser desktop: scratch a corner (only that area clears), scratch to ≥60 %
  (auto-opens once), opened card shows the same value as `GET` order state.
- Browser mobile emulation: finger scratch clears along the path.
- Reload after playing: same voucher value/code; no new voucher.

---

## Task 10 — Memory update

**Files**
- `.ai/CURRENT_STATE.md`

**Steps**
- Add a dated line/section for: auth toasts + failure semantics, RewardResult
  redesign, whack-a-mole hammer, treasure-hunt replacement + retire migration,
  scratch card rework, and the verification results/commit hash once known.
- Keep it under the existing structure; no duplicated design prose.

---

## Task 11 — Full verification

**Commands**
```
cmd /c "npm run build"     (server)
cmd /c "npm test"          (server)
cmd /c "npm run build"     (client)
cmd /c "npm run lint"      (client)
```

**Browser matrix** (dev servers: server `:5000`, client `:5173`; credentials
admin `admin@store3d.com`/`admin123`, customer `khach@store3d.com`/`khach123`;
Playwright viewport is 1.5× scaled, so request `desired/1.5` and verify via DOM
measurements).

- **Auth:** login success toast once; wrong password inline error + no success
  toast; logout success toast + navbar flips + redirect; logout with `/api`
  blocked → error toast, still signed in; 401 logout treated as success; login
  as another account → previous user's badge/pending play gone; page switch
  after logout.
- **Voucher panel:** copy writes clipboard (read back), single code, expiry +
  min order + max discount visible, close and continue shopping, view coupons.
- **Mini-game entry:** play-now from order-complete invite; play-later then
  return via navbar badge; play from order detail; one play only (second start
  resumes/denies, no second voucher); reload history intact; offline then
  return.
- **Whack-a-mole:** hit/miss/rapid double-click/hammer sync at desktop + tap on
  mobile.
- **Treasure-hunt:** treasure end, trap end, timer end.
- **Scratch:** partial area, threshold, real value, mobile touch, reload.
- **Regression:** address form (2 fields), compact desktop news, desktop
  density at 100 % zoom, order-detail mini-game sync.
- Watch the console/network for image 404s (esp. `treasure-hunt.svg`) and
  uncaught rejections.

---

## Task 12 — Git, push, `main` fast-forward, Vercel verification

**Steps**
1. `git status`, `git diff`, `git diff --cached`, `git log --oneline -3`,
   `git rev-parse --abbrev-ref HEAD`, `git fetch origin --prune`.
2. Stage only in-scope files (explicit `git add <paths>`), excluding
   `review-artifacts/`, private test data, `.env*`, build output. Preserve prior
   uncommitted work.
3. Commit once:
   `feat: improve authentication feedback and mini-game experience`.
4. Push `redesign/figma-full`.
5. Fast-forward `main` only if `origin/main` is still an ancestor of HEAD
   (`git merge-base --is-ancestor origin/main HEAD`); otherwise stop and report.
   Do not touch `master`/`dev`/`develop`; no force-push.
6. Verify Production without Vercel CLI/token: poll
   `https://ruby-3d-store.vercel.app` for the new build marker/asset, then
   smoke-test `/`, login/logout, account, order detail, mini-game modal, new
   games, voucher area, address form, news. Report that `READY`/Production status
   could not be read from the Vercel API (no CLI/auth) and that verification is
   domain-based.

---

## Done criteria

- All four commands green; 127+ server tests pass.
- Every browser item above passes at desktop/tablet/mobile.
- Single commit on `redesign/figma-full`, pushed; `main` fast-forwarded only if
  safe; Production domain serves the new build.
- Final report covers auth changes, voucher before/after, whack improvements,
  replacement game, scratch behaviour, per-game tests, build/lint/test status,
  commit hash, pushed branch, Production commit, deployment status/URL, and any
  unverified items.
