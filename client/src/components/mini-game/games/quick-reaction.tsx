import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib'
import { GameHud } from './game-hud'
import { useCountdown } from './use-countdown'
import type { GameComponentProps } from './types'

const ROUNDS = 5

type Phase = 'wait' | 'go' | 'feedback'

/** Quick Reaction: tap the instant the pad turns green. False starts score 0. */
export function QuickReaction({ config, onGameEnd }: GameComponentProps) {
  const [phase, setPhase] = useState<Phase>('wait')
  const [round, setRound] = useState(1)
  const [score, setScore] = useState(0)
  const [message, setMessage] = useState('Chờ tín hiệu chuyển màu...')
  const scoreRef = useRef(0)
  const finishedRef = useRef(false)
  const goAtRef = useRef<number | null>(null)
  const bestRef = useRef<number | null>(null)
  const timeoutsRef = useRef<number[]>([])

  const clearTimers = () => {
    for (const id of timeoutsRef.current) window.clearTimeout(id)
    timeoutsRef.current = []
  }

  const finish = useCallback(
    (finalScore: number, meta?: Record<string, number>) => {
      if (finishedRef.current) return
      finishedRef.current = true
      clearTimers()
      onGameEnd(finalScore, meta)
    },
    [onGameEnd],
  )

  const left = useCountdown(config.durationSeconds, () =>
    finish(scoreRef.current, { bestMs: bestRef.current ?? 0 }),
  )

  const scheduleRound = useCallback(() => {
    setPhase('wait')
    setMessage('Chờ tín hiệu chuyển màu...')
    goAtRef.current = null
    const delay = 900 + Math.random() * 1400
    const id = window.setTimeout(() => {
      goAtRef.current = performance.now()
      setPhase('go')
      setMessage('CHẠM NGAY!')
    }, delay)
    timeoutsRef.current.push(id)
  }, [])

  useEffect(() => {
    scheduleRound()
    return clearTimers
  }, [scheduleRound])

  const nextRound = (nextScore: number, best: number | null) => {
    if (round >= ROUNDS) {
      finish(nextScore, { bestMs: best ?? 0 })
      return
    }
    setRound((r) => r + 1)
    const id = window.setTimeout(scheduleRound, 700)
    timeoutsRef.current.push(id)
  }

  const tap = () => {
    if (finishedRef.current) return

    if (phase === 'wait') {
      // False start: round is lost, no points.
      setPhase('feedback')
      setMessage('Chạm sớm! Vòng này 0 điểm.')
      nextRound(scoreRef.current, bestRef.current)
      return
    }

    if (phase === 'go' && goAtRef.current !== null) {
      const ms = Math.round(performance.now() - goAtRef.current)
      const points = Math.max(5, Math.min(20, Math.round(20 - ms / 30)))
      const nextScore = scoreRef.current + points
      scoreRef.current = nextScore
      setScore(nextScore)
      bestRef.current = bestRef.current === null ? ms : Math.min(bestRef.current, ms)
      setPhase('feedback')
      setMessage(`Phản xạ ${ms}ms — +${points} điểm`)
      nextRound(nextScore, bestRef.current)
    }
  }

  return (
    <div className="w-full">
      <GameHud
        left={left}
        total={config.durationSeconds}
        score={score}
        round={`Vòng ${Math.min(round, ROUNDS)}/${ROUNDS}`}
      />
      <button
        type="button"
        onClick={tap}
        className={cn(
          'mx-auto flex h-52 w-full max-w-md flex-col items-center justify-center gap-2 rounded-2xl border-2 text-center transition-colors',
          phase === 'go'
            ? 'border-emerald-400 bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
            : phase === 'wait'
              ? 'border-border bg-muted text-foreground'
              : 'border-primary/40 bg-primary/10 text-primary',
        )}
      >
        <span className="text-2xl font-extrabold tracking-wide">{message}</span>
        <span className="text-xs opacity-80">
          {phase === 'go' ? 'Chạm thật nhanh!' : 'Đừng chạm khi chưa có tín hiệu.'}
        </span>
      </button>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        5 vòng. Chạm càng nhanh điểm càng cao; chạm sớm mất điểm vòng đó.
      </p>
    </div>
  )
}
