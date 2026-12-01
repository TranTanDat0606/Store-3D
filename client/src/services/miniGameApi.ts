import apiClient from './apiClient'
import type { ApiResponse } from '@/types'
import type { AssignedGameConfig } from './rewardApi'

export type MiniGameStatus = 'active' | 'disabled' | 'locked'
export type RewardTierType = 'percent' | 'fixed' | 'none'

export interface AdminRewardTier {
  _id: string
  key: string
  label: string
  probability: number
  type: RewardTierType
  value: number
  minOrder: number
  maxDiscount: number | null
  validDays: number
  stock: number | null
  issued: number
  active: boolean
  order: number
}

export interface AdminMiniGameStats {
  plays: number
  completed: number
  wins: number
  noReward: number
  vouchersIssued: number
  byTier: Record<string, number>
}

export interface AdminMiniGame {
  _id: string
  key: string
  name: string
  description: string
  icon: string
  status: MiniGameStatus
  statusNote: string
  assignable: boolean
  order: number
  config: AssignedGameConfig
  tiers: AdminRewardTier[]
  stats: AdminMiniGameStats
}

export interface RewardTierPayload {
  key: string
  label: string
  probability: number
  type: RewardTierType
  value: number
  minOrder: number
  maxDiscount: number | null
  validDays: number
  stock: number | null
  active: boolean
}

export const miniGameApi = {
  list: () =>
    apiClient.get<ApiResponse<AdminMiniGame[]>>('/admin/mini-games').then((r) => r.data.data),

  updateStatus: (key: string, status: MiniGameStatus, note?: string) =>
    apiClient
      .patch<ApiResponse<unknown>>(`/admin/mini-games/${key}/status`, { status, note })
      .then((r) => r.data.data),

  updateConfig: (key: string, config: AssignedGameConfig) =>
    apiClient
      .put<ApiResponse<unknown>>(`/admin/mini-games/${key}/config`, config)
      .then((r) => r.data.data),

  updateRewards: (key: string, tiers: RewardTierPayload[]) =>
    apiClient
      .put<ApiResponse<unknown>>(`/admin/mini-games/${key}/rewards`, { tiers })
      .then((r) => r.data.data),
}
