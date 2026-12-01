# Mini-game reward system — design (2026-11-25)

## Goal

Six playable mini games, one random server-assigned play per completed order, an
admin page that manages game status, gameplay config, reward tiers and statistics.

## What the project already has (integration points)

| Concern | Existing artefact | Decision |
|---|---|---|
| Play / session record | `server/src/models/GameSession.ts` | **Reused as `MiniGamePlay`** (extended, not duplicated) |
| Issued voucher | `server/src/models/UserCoupon.ts` | **Reused as `UserVoucher`** (extended with fixed/minOrder/maxDiscount/game) |
| Reward outcome | `server/src/config/rewards.ts` `REWARD_TIERS` (score → %) | Replaced by **admin-editable probability tiers** per game (server-authoritative) |
| Customer API | `POST /api/rewards/game/{start,complete}`, `GET /api/rewards/my-coupons` | Extended, same paths |
| Admin API | `POST /api/rewards/game/test-start` | Kept; new `/api/admin/mini-games` surface |
| Customer UI | `components/mini-game/mini-game-modal.tsx` + `useGameSession` | Rewritten; single MIU-9 game stays available for admin test play |
| Admin UI | `pages/admin/mini-game-page.tsx` | Rewritten |
| Coupon math | `services/discountMath.ts` (`computeDiscount`) | Single formula site kept; added per-voucher cap |
| Checkout / order redemption | `couponService.apply`, `orderService.resolveCoupon` | Unchanged flow, now passes the voucher's real `minOrder`/`maxDiscount` |

## Data model (MongoDB / Mongoose)

```
MiniGame (minigames)          key unique, status active|disabled|locked,
                              gameplay config (durationSeconds, targetScore,
                              maxScore, instructions)
GameRewardTier (gamerewardtiers)
                              {game, key} unique; probability, type
                              percent|fixed|none, value, minOrder, maxDiscount,
                              validDays, stock (null = unlimited), issued,
                              active
GameSession (gamesessions)    == MiniGamePlay; + game, rewardTier,
                              rewardSnapshot, scoreMeta; unique order index
UserCoupon (usercoupons)      == UserVoucher; + type percent|fixed, minOrder,
                              maxDiscount, game, rewardTier, label
```

Relationships: User→GameSession 1:N · MiniGame→GameSession 1:N ·
Order→GameSession 1:0..1 (unique `order`) · MiniGame→GameRewardTier 1:N ·
GameRewardTier→UserCoupon 1:N · User→UserCoupon 1:N. `orders` is not touched.

### Index / migration fix

`GameSession` had a TTL index on `expiresAt` that **deleted completed plays
after 5 minutes**, re-enabling a second play for the same order. The TTL index is
removed; ordered plays are now permanent and protected by a unique partial index
on `order`. A boot-time idempotent migration drops the legacy index.

## Reward integrity

- The reward tier is drawn **on the server at session start** (`crypto.randomInt`
  weighted roll), persisted on the session, and only revealed after completion.
  The client score never influences the reward.
- Active, in-stock tiers only. Disabled/exhausted tiers are excluded and their
  probability mass is redistributed proportionally over the remaining tiers
  (explicit normalisation rule). No available tier → no voucher.
- Probability must sum to 100 ± 0.01 for active tiers (validated on save).
- Stock is claimed with one conditional atomic `findOneAndUpdate`
  (`issued < stock`); a lost claim means no voucher (never an oversell).
- `active → completed` is one atomic transition, so a play can issue at most one
  voucher. A retried completion returns the stored result (idempotent) instead of
  a second voucher.
- `order` unique index + `{user, order}` unique index enforce one play per order
  even under concurrent requests.

## API

Customer (`requireAuth`):
- `GET  /api/rewards/orders/:orderId/game` — eligibility + play state
- `POST /api/rewards/game/start` `{orderId}` — random assignment
- `POST /api/rewards/game/complete` `{sessionId, score}` — validated result
- `GET  /api/rewards/my-coupons` — unchanged

Admin (`requireAuth, requireAdmin`), mounted `/api/admin/mini-games`:
- `GET  /` — six games + tiers + stats
- `PATCH /:key/status` `{status, note?}`
- `PUT  /:key/config`
- `PUT  /:key/rewards` `{tiers: [...]}` (full replace, sum = 100)

## Out of scope

- No changes to order status flow, payment, authentication or admin RBAC.
- No new dependencies. Derived statistics only from stored plays/vouchers.
