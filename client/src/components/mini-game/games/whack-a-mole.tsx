import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib'
import { GameHud } from './game-hud'
import { useCountdown } from './use-countdown'
import type { GameComponentProps } from './types'

const HOLES = Array.from({ length: 9 }, (_, i) => i)

/** Whack-a-Mole: tap the mole while it peeks out of a hole. */
export function WhackAMole({ config, onGameEnd }: GameComponentProps) {
  const [active, setActive] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [hits, setHits] = useState(0)
  const scoreRef = useRef(0)
  const hitsRef = useRef(0)
  const finishedRef = useRef(false)
  const hideTimer = useRef<number | null>(null)

  const finish = useCallback(
    (finalScore: number, meta?: Record<string, number>) => {
      if (finishedRef.current) return
      finishedRef.current = true
      if (hideTimer.current) window.clearTimeout(hideTimer.current)
      onGameEnd(finalScore, meta)
    },
    [onGameEnd],
  )

  const left = useCountdown(config.durationSeconds, () =>
    finish(scoreRef.current, { hits: hitsRef.current }),
  )

  useEffect(() => {
    if (finishedRef.current) return
    const spawn = window.setInterval(() => {
      if (finishedRef.current) return
      const hole = Math.floor(Math.random() * HOLES.length)
      setActive(hole)
      if (hideTimer.current) window.clearTimeout(hideTimer.current)
      hideTimer.current = window.setTimeout(() => setActive(null), 620)
    }, 700)
    return () => {
      window.clearInterval(spawn)
      if (hideTimer.current) window.clearTimeout(hideTimer.current)
    }
  }, [])

  const whack = (hole: number) => {
    if (finishedRef.current || hole !== active) return
    setActive(null)
    const next = scoreRef.current + 2
    scoreRef.current = next
    hitsRef.current += 1
    setScore(next)
    setHits(hitsRef.current)
  }

  return (
    <div className="w-full">
      <GameHud left={left} total={config.durationSeconds} score={score} round={`${hits} lần trúng`} />
      <div className="mx-auto grid max-w-sm grid-cols-3 gap-2 rounded-2xl border border-border bg-gradient-to-b from-amber-50/60 to-background p-3 sm:gap-3 sm:p-4">
        {HOLES.map((hole) => (
          <button
            key={hole}
            type="button"
            onClick={() => whack(hole)}
            aria-label={active === hole ? 'Đập chuột chũi' : 'Ô trống'}
            className={cn(
              'relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border transition-all',
              active === hole
                ? 'border-primary bg-primary/10'
                : 'border-border bg-[#E7E0D2] hover:bg-[#DDD4C2]',
            )}
          >
            <span
              className={cn(
                'text-3xl transition-transform duration-150 sm:text-4xl',
                active === hole ? 'translate-y-0 scale-110' : 'translate-y-8 opacity-0',
              )}
              aria-hidden="true"
            >
              🐹
            </span>
            <span className="absolute bottom-1 h-1.5 w-8 rounded-full bg-black/10" />
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Mỗi lần chạm trúng được cộng 2 điểm. Bỏ lỡ không bị trừ điểm.
      </p>
    </div>
  )
}
