import apiClient from './apiClient'
import type { ApiResponse, UserCoupon } from '@/types'

export interface AssignedGameConfig {
  durationSeconds: number
  targetScore: number
  maxScore: number
  instructions: string[]
}

/** The game the server assigned to this play (never chosen by the client). */
export interface AssignedGame {
  key: string
  name: string
  description: string
  icon: string
  config: AssignedGameConfig
}

export interface GameStartResponse {
  sessionId: string
  expiresAt: string
  game: AssignedGame | null
  resumed: boolean
}

export interface GameReward {
  code: string
  label: string
  type: 'percent' | 'fixed'
  /** Percent value or fixed VND amount. */
  value: number
  /** Alias of `value` kept for older call sites. */
  discount: number
  minOrder: number
  maxDiscount: number | null
  expiresAt: string
}

export interface GameCompleteResponse {
  score: number
  game: AssignedGame | null
  reward: GameReward | null
  rewardSkipped: string | null
}

export interface OrderGamePlay {
  sessionId: string
  status: 'active' | 'completed' | 'expired'
  expiresAt: string
  game: AssignedGame | null
  result: GameCompleteResponse | null
}

export type OrderGameReason =
  | 'ok'
  | 'order-not-completed'
  | 'already-played'
  | 'playing'
  | 'session-expired'

export interface OrderGameState {
  eligible: boolean
  reason: OrderGameReason
  play: OrderGamePlay | null
}

/** One completed order that still owes the customer an unused mini-game play. */
export interface PendingPlay {
  orderId: string
  orderCode: string
  total: number
  completedAt: string
}

export interface PendingPlays {
  count: number
  plays: PendingPlay[]
}

export const rewardApi = {
  /** Read-only: never mints a session or a voucher, safe to poll. */
  pendingPlays: () =>
    apiClient.get<ApiResponse<PendingPlays>>('/rewards/pending-plays').then((r) => r.data.data),

  orderGameState: (orderId: string) =>
    apiClient
      .get<ApiResponse<OrderGameState>>(`/rewards/orders/${orderId}/game`)
      .then((r) => r.data.data),

  startGame: (orderId: string) =>
    apiClient
      .post<ApiResponse<GameStartResponse>>('/rewards/game/start', { orderId })
      .then((r) => r.data.data),

  startTestGame: (gameKey?: string) =>
    apiClient
      .post<ApiResponse<GameStartResponse>>('/rewards/game/test-start', gameKey ? { gameKey } : {})
      .then((r) => r.data.data),

  completeGame: (sessionId: string, score: number, meta?: Record<string, number>) =>
    apiClient
      .post<ApiResponse<GameCompleteResponse>>('/rewards/game/complete', { sessionId, score, meta })
      .then((r) => r.data.data),

  myCoupons: () =>
    apiClient.get<ApiResponse<UserCoupon[]>>('/rewards/my-coupons').then((r) => r.data.data),
}
