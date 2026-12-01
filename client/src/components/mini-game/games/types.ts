import type { AssignedGameConfig } from '@/services/rewardApi'

export interface GameComponentProps {
  config: AssignedGameConfig
  /** Called exactly once when the round ends; server clamps/validates the score. */
  onGameEnd: (score: number, meta?: Record<string, number>) => void
}
