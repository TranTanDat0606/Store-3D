import { useCallback, useRef, useState } from 'react'
import {
  rewardApi,
  type AssignedGame,
  type GameCompleteResponse,
} from '@/services/rewardApi'
import { getErrorMessage } from '@/services/apiClient'

type GameStatus = 'idle' | 'starting' | 'playing' | 'completing' | 'done' | 'error'

interface GameSessionState {
  status: GameStatus
  sessionId: string | null
  expiresAt: Date | null
  game: AssignedGame | null
  result: GameCompleteResponse | null
  error: string | null
  isTest: boolean
}

const INITIAL: GameSessionState = {
  status: 'idle',
  sessionId: null,
  expiresAt: null,
  game: null,
  result: null,
  error: null,
  isTest: false,
}

/**
 * Customer/admin test mini-game session.
 *
 * The server owns everything: which game is assigned, the reward outcome, the
 * voucher code and stock. The hook only transports the session id, the clamped
 * cosmetic score and the meta breakdown.
 */
export function useGameSession() {
  const [state, setState] = useState<GameSessionState>(INITIAL)
  const sessionRef = useRef<string | null>(null)
  const gameRef = useRef<AssignedGame | null>(null)

  const begin = useCallback(
    async (isTest: boolean, orderId?: string, gameKey?: string) => {
      sessionRef.current = null
      gameRef.current = null
      setState({ ...INITIAL, status: 'starting', isTest })
      try {
        const data = isTest
          ? await rewardApi.startTestGame(gameKey)
          : await rewardApi.startGame(orderId ?? '')
        sessionRef.current = data.sessionId
        gameRef.current = data.game
        setState({
          status: 'playing',
          sessionId: data.sessionId,
          expiresAt: new Date(data.expiresAt),
          game: data.game,
          result: null,
          error: null,
          isTest,
        })
        return data
      } catch (err) {
        setState({ ...INITIAL, status: 'error', error: getErrorMessage(err), isTest })
        return null
      }
    },
    [],
  )

  const startGame = useCallback((orderId: string) => begin(false, orderId), [begin])
  const startTestGame = useCallback(
    (gameKey?: string) => begin(true, undefined, gameKey),
    [begin],
  )

  const completeGame = useCallback(
    async (rawScore: number, meta?: Record<string, number>) => {
      const sessionId = sessionRef.current
      if (!sessionId) return null

      const maxScore = gameRef.current?.config.maxScore ?? 10_000
      const score = Math.min(Math.max(0, Math.round(rawScore)), maxScore)

      setState((s) => ({ ...s, status: 'completing' }))
      try {
        const result = await rewardApi.completeGame(sessionId, score, meta)
        sessionRef.current = null
        setState((s) => ({ ...s, status: 'done', result }))
        return result
      } catch (err) {
        sessionRef.current = null
        setState((s) => ({ ...s, status: 'error', error: getErrorMessage(err) }))
        return null
      }
    },
    [],
  )

  const reset = useCallback(() => {
    sessionRef.current = null
    gameRef.current = null
    setState(INITIAL)
  }, [])

  return { ...state, startGame, startTestGame, completeGame, reset }
}
