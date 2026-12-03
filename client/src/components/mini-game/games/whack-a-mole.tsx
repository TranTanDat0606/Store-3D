import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { cn } from '@/lib'
import { GameHud } from './game-hud'
import { HammerCursor } from './hammer-cursor'
import { useCountdown } from './use-countdown'
import type { GameComponentProps } from './types'

const HOLES = Array.from({ length: 9 }, (_, i) => i)
/** Mole visible window and spawn cadence line up with the ~300 ms swing. */
const MOLE_VISIBLE_MS = 700
const SPAWN_EVERY_MS = 750
const SWING_MS = 300

interface Point {
  x: number
  y: number
}

interface Impact extends Point {
  id: number
  hit: boolean
}

/** Whack-a-Mole: swing the hammer at the mole while it peeks out of a hole. */
export function WhackAMole({ config, onGameEnd }: GameComponentProps) {
  const [active, setActive] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [hits, setHits] = useState(0)
  const [pointer, setPointer] = useState<Point | null>(null)
  const [swinging, setSwinging] = useState(false)
  const [impact, setImpact] = useState<Impact | null>(null)

  const boardRef = useRef<HTMLDivElement | null>(null)
  const scoreRef = useRef(0)
  const hitsRef = useRef(0)
  const finishedRef = useRef(false)
  const activeRef = useRef<number | null>(null)
  const hideTimer = useRef<number | null>(null)
  const swingTimer = useRef<number | null>(null)
  const impactTimer = useRef<number | null>(null)
  const swingUntilRef = useRef(0)
  const touchHideTimer = useRef<number | null>(null)

  const clearTimers = useCallback(() => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current)
    if (swingTimer.current) window.clearTimeout(swingTimer.current)
    if (impactTimer.current) window.clearTimeout(impactTimer.current)
    if (touchHideTimer.current) window.clearTimeout(touchHideTimer.current)
  }, [])

  const finish = useCallback(
    (finalScore: number, meta?: Record<string, number>) => {
      if (finishedRef.current) return
      finishedRef.current = true
      clearTimers()
      activeRef.current = null
      onGameEnd(finalScore, meta)
    },
    [clearTimers, onGameEnd],
  )

  const left = useCountdown(config.durationSeconds, () =>
    finish(scoreRef.current, { hits: hitsRef.current }),
  )

  useEffect(() => {
    if (finishedRef.current) return
    const spawn = window.setInterval(() => {
      if (finishedRef.current) return
      const hole = Math.floor(Math.random() * HOLES.length)
      activeRef.current = hole
      setActive(hole)
      if (hideTimer.current) window.clearTimeout(hideTimer.current)
      hideTimer.current = window.setTimeout(() => {
        if (activeRef.current === hole) {
          activeRef.current = null
          setActive(null)
        }
      }, MOLE_VISIBLE_MS)
    }, SPAWN_EVERY_MS)
    return () => {
      window.clearInterval(spawn)
    }
  }, [])

  useEffect(() => () => clearTimers(), [clearTimers])

  const pointInBoard = (clientX: number, clientY: number): Point => {
    const rect = boardRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return { x: clientX - rect.left, y: clientY - rect.top }
  }

  const swing = () => {
    const now = Date.now()
    // One swing at a time: rapid clicks never restart a running animation.
    if (now < swingUntilRef.current) return
    swingUntilRef.current = now + SWING_MS
    setSwinging(true)
    if (swingTimer.current) window.clearTimeout(swingTimer.current)
    swingTimer.current = window.setTimeout(() => setSwinging(false), SWING_MS)
  }

  const showImpact = (at: Point, hit: boolean) => {
    setImpact({ ...at, id: Date.now(), hit })
    if (impactTimer.current) window.clearTimeout(impactTimer.current)
    impactTimer.current = window.setTimeout(() => setImpact(null), 320)
  }

  const whack = (hole: number, at: Point) => {
    if (finishedRef.current) return
    const hit = hole === activeRef.current
    showImpact(at, hit)
    if (!hit) return
    // Clear synchronously so a second click in the same frame cannot re-score.
    activeRef.current = null
    setActive(null)
    const next = scoreRef.current + 2
    scoreRef.current = next
    hitsRef.current += 1
    setScore(next)
    setHits(hitsRef.current)
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>, hole: number) => {
    const at = pointInBoard(event.clientX, event.clientY)
    setPointer(at)
    if (touchHideTimer.current) window.clearTimeout(touchHideTimer.current)
    swing()
    whack(hole, at)
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch') return
    if (touchHideTimer.current) window.clearTimeout(touchHideTimer.current)
    touchHideTimer.current = window.setTimeout(() => setPointer(null), 350)
  }

  const handleKeyboard = (event: ReactMouseEvent<HTMLButtonElement>, hole: number) => {
    // Mouse/touch clicks are handled on pointerdown; only keyboard activation
    // produces a click with detail === 0.
    if (event.detail !== 0) return
    const rect = boardRef.current?.getBoundingClientRect()
    const cell = event.currentTarget.getBoundingClientRect()
    const at = rect
      ? {
          x: cell.left + cell.width / 2 - rect.left,
          y: cell.top + cell.height / 2 - rect.top,
        }
      : { x: 0, y: 0 }
    setPointer(at)
    swing()
    whack(hole, at)
  }

  return (
    <div className="w-full">
      <GameHud left={left} total={config.durationSeconds} score={score} round={`${hits} lần trúng`} />
      <div
        ref={boardRef}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={cn(
          'relative mx-auto grid max-w-sm grid-cols-3 gap-2 overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-amber-50/60 to-background p-3 select-none touch-none sm:gap-3 sm:p-4',
          '[@media(pointer:fine)]:cursor-none',
        )}
      >
        <HammerCursor
          x={pointer?.x ?? 0}
          y={pointer?.y ?? 0}
          visible={pointer !== null}
          swinging={swinging}
        />
        {impact ? (
          <span
            key={impact.id}
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute z-10 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-4',
              'animate-ping [animation-duration:320ms] [animation-iteration-count:1]',
              impact.hit ? 'border-emerald-400' : 'border-muted-foreground/50',
            )}
            style={{ left: impact.x, top: impact.y }}
          />
        ) : null}
        {HOLES.map((hole) => (
          <button
            key={hole}
            type="button"
            onPointerDown={(event) => handlePointerDown(event, hole)}
            onClick={(event) => handleKeyboard(event, hole)}
            aria-label={active === hole ? 'Đập chuột chũi' : 'Ô trống'}
            className={cn(
              'relative flex aspect-square min-h-16 items-center justify-center overflow-hidden rounded-xl border transition-all',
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
