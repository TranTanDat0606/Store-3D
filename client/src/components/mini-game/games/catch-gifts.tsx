import { useCallback, useEffect, useRef, useState } from 'react'
import { GameHud } from './game-hud'
import { useCountdown } from './use-countdown'
import type { GameComponentProps } from './types'

interface Gift {
  id: number
  x: number
  y: number
  speed: number
  emoji: string
}

const GIFT_EMOJIS = ['🎁', '💎', '⭐', '🎀', '🧸']

/** Catch the Gifts: move the basket left/right to catch falling gifts. */
export function CatchGifts({ config, onGameEnd }: GameComponentProps) {
  const [basket, setBasket] = useState(50)
  const [gifts, setGifts] = useState<Gift[]>([])
  const [score, setScore] = useState(0)
  const [caught, setCaught] = useState(0)
  const scoreRef = useRef(0)
  const caughtRef = useRef(0)
  const basketRef = useRef(50)
  const finishedRef = useRef(false)
  const areaRef = useRef<HTMLDivElement | null>(null)
  const giftsRef = useRef<Gift[]>([])

  const finish = useCallback(
    (finalScore: number, meta?: Record<string, number>) => {
      if (finishedRef.current) return
      finishedRef.current = true
      onGameEnd(finalScore, meta)
    },
    [onGameEnd],
  )

  const left = useCountdown(config.durationSeconds, () =>
    finish(scoreRef.current, { caught: caughtRef.current }),
  )

  useEffect(() => {
    basketRef.current = basket
  }, [basket])

  useEffect(() => {
    let last = performance.now()
    let raf = 0
    let spawnTimer = 0
    let id = 0
    let disposed = false

    const loop = (now: number) => {
      if (disposed) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      spawnTimer += dt
      if (spawnTimer > 0.62 && !finishedRef.current) {
        spawnTimer = 0
        giftsRef.current.push({
          id: id++,
          x: 8 + Math.random() * 84,
          y: -6,
          speed: 26 + Math.random() * 18,
          emoji: GIFT_EMOJIS[Math.floor(Math.random() * GIFT_EMOJIS.length)],
        })
      }

      let caughtNow = 0
      giftsRef.current = giftsRef.current.flatMap((gift) => {
        const y = gift.y + gift.speed * dt
        if (y >= 82 && y <= 96 && Math.abs(gift.x - basketRef.current) <= 10) {
          caughtNow += 1
          return []
        }
        if (y > 108) return []
        return [{ ...gift, y }]
      })

      if (caughtNow > 0) {
        scoreRef.current += 2 * caughtNow
        caughtRef.current += caughtNow
        setScore(scoreRef.current)
        setCaught(caughtRef.current)
      }
      setGifts(giftsRef.current.slice())

      raf = requestAnimationFrame(loop)
    }

    raf = requestAnimationFrame(loop)
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
    }
  }, [])

  const moveBasket = (clientX: number) => {
    const area = areaRef.current
    if (!area) return
    const rect = area.getBoundingClientRect()
    const pct = ((clientX - rect.left) / rect.width) * 100
    setBasket(Math.max(8, Math.min(92, pct)))
  }

  return (
    <div className="w-full">
      <GameHud left={left} total={config.durationSeconds} score={score} round={`${caught} quà`} />
      <div
        ref={areaRef}
        className="relative mx-auto h-64 w-full max-w-md touch-none overflow-hidden rounded-xl border border-border bg-gradient-to-b from-sky-50 to-amber-50/70"
        onPointerMove={(event) => moveBasket(event.clientX)}
        onPointerDown={(event) => moveBasket(event.clientX)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') setBasket((x) => Math.max(8, x - 8))
          if (event.key === 'ArrowRight') setBasket((x) => Math.min(92, x + 8))
        }}
        tabIndex={0}
        role="application"
        aria-label="Khu vực hứng quà: di chuyển chuột hoặc dùng phím mũi tên"
      >
        {gifts.map((gift) => (
          <span
            key={gift.id}
            className="absolute -translate-x-1/2 text-2xl"
            style={{ left: `${gift.x}%`, top: `${gift.y}%` }}
            aria-hidden="true"
          >
            {gift.emoji}
          </span>
        ))}
        <div
          className="absolute bottom-2 -translate-x-1/2 text-4xl transition-[left] duration-75"
          style={{ left: `${basket}%` }}
          aria-hidden="true"
        >
          🧺
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Di chuyển chuột/ngón tay hoặc dùng phím ← → để hứng quà. Mỗi món quà được 2 điểm.
      </p>
    </div>
  )
}
