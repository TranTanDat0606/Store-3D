import type { ComponentType } from 'react'
import type { GameComponentProps } from './types'
import { LuckyWheel } from './lucky-wheel'
import { ScratchCard } from './scratch-card'
import { MemoryMatch } from './memory-match'
import { WhackAMole } from './whack-a-mole'
import { CatchGifts } from './catch-gifts'
import { QuickReaction } from './quick-reaction'
import { TreasureHunt } from './treasure-hunt'

/**
 * Server game key → React component. The server decides which key is assigned;
 * clients may not substitute another game.
 */
export const GAME_COMPONENTS: Record<string, ComponentType<GameComponentProps>> = {
  'lucky-wheel': LuckyWheel,
  'scratch-card': ScratchCard,
  'memory-match': MemoryMatch,
  'whack-a-mole': WhackAMole,
  'catch-gifts': CatchGifts,
  'treasure-hunt': TreasureHunt,
  // Legacy sessions created before the replacement still render this game.
  'quick-reaction': QuickReaction,
}

export function getGameComponent(key: string | undefined) {
  if (!key) return null
  return GAME_COMPONENTS[key] ?? null
}
