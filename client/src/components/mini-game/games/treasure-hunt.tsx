import { useCallback, useEffect, useRef, useState } from 'react'
import { Gem, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib'
import { GameHud } from './game-hud'
import { useCountdown } from './use-countdown'
import type { GameComponentProps } from './types'

type CellKind = 'treasure' | 'trap' | 'empty'

const TREASURES = 5
const TRAPS = 3
const CELLS = 16

function buildBoard(): CellKind[] {
  const board: CellKind[] = [
    ...Array<CellKind>(TREASURES).fill('treasure'),
    ...Array<CellKind>(TRAPS).fill('trap'),
    ...Array<CellKind>(CELLS - TREASURES - TRAPS).fill('empty'),
  ]
  for (let i = board.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[board[i], board[j]] = [board[j], board[i]]
  }
  return board
}

function finalScore(treasures: number, traps: number, secondsLeft: number) {
  return Math.max(0, treasures * 10 + Math.min(60, secondsLeft * 2) - traps * 5)
}

/**
 * Treasure Hunt: dig a 4×4 grid, find 5 treasures and avoid 3 traps.
 * Ends on 5 treasures, 3 traps, or when the timer runs out.
 */
export function TreasureHunt({ config, onGameEnd }: GameComponentProps) {
  const [board] = useState<CellKind[]>(() => buildBoard())
  const [revealed, setRevealed] = useState<number[]>([])
  const [score, setScore] = useState(0)
  const [treasures, setTreasures] = useState(0)
  const [traps, setTraps] = useState(0)

  const treasuresRef = useRef(0)
  const trapsRef = useRef(0)
  const revealedRef = useRef<Set<number>>(new Set())
  const finishedRef = useRef(false)
  const leftRef = useRef(config.durationSeconds)

  const finish = useCallback(
    (secondsLeft: number) => {
      if (finishedRef.current) return
      finishedRef.current = true
      onGameEnd(finalScore(treasuresRef.current, trapsRef.current, secondsLeft), {
        treasures: treasuresRef.current,
        traps: trapsRef.current,
      })
    },
    [onGameEnd],
  )

  const left = useCountdown(config.durationSeconds, () => finish(0))

  useEffect(() => {
    leftRef.current = left
  }, [left])

  const dig = (index: number) => {
    if (finishedRef.current || revealedRef.current.has(index)) return
    revealedRef.current.add(index)
    setRevealed((prev) => [...prev, index])

    const kind = board[index]
    if (kind === 'empty') return

    if (kind === 'treasure') {
      treasuresRef.current += 1
      setTreasures(treasuresRef.current)
    } else {
      trapsRef.current += 1
      setTraps(trapsRef.current)
    }

    setScore(
      Math.max(0, treasuresRef.current * 10 - trapsRef.current * 5),
    )

    if (treasuresRef.current === TREASURES || trapsRef.current === TRAPS) {
      finish(leftRef.current)
    }
  }

  return (
    <div className="w-full">
      <GameHud
        left={left}
        total={config.durationSeconds}
        score={score}
        round={`${treasures}/${TREASURES} kho báu`}
      />
      <div className="mx-auto max-w-sm rounded-2xl border border-border bg-gradient-to-b from-amber-50/70 to-background p-3 sm:p-4">
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
          <span className="flex items-center gap-1 text-amber-600">
            <Gem className="size-3.5" /> {treasures}/{TREASURES}
          </span>
          <span className="flex items-center gap-1 text-rose-600">
            <TriangleAlert className="size-3.5" /> {traps}/{TRAPS} bẫy
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {board.map((kind, index) => {
            const isRevealed = revealed.includes(index)
            return (
              <button
                key={index}
                type="button"
                onClick={() => dig(index)}
                disabled={isRevealed || finishedRef.current}
                aria-label={
                  !isRevealed
                    ? 'Ô chưa đào'
                    : kind === 'treasure'
                      ? 'Kho báu'
                      : kind === 'trap'
                        ? 'Bẫy'
                        : 'Ô trống'
                }
                className={cn(
                  'flex aspect-square min-h-14 items-center justify-center rounded-xl border text-2xl transition-all duration-150',
                  !isRevealed &&
                    'border-amber-300/70 bg-[#E7E0D2] hover:-translate-y-0.5 hover:bg-[#DDD4C2] active:scale-95',
                  isRevealed && kind === 'treasure' && 'border-amber-500 bg-amber-100 text-amber-600',
                  isRevealed && kind === 'trap' && 'border-rose-400 bg-rose-100 text-rose-600',
                  isRevealed && kind === 'empty' && 'border-border bg-muted/60 text-muted-foreground',
                )}
              >
                {!isRevealed ? (
                  <span className="size-2.5 rounded-full bg-amber-700/30" aria-hidden="true" />
                ) : kind === 'treasure' ? (
                  <Gem className="size-6" aria-hidden="true" />
                ) : kind === 'trap' ? (
                  <TriangleAlert className="size-6" aria-hidden="true" />
                ) : (
                  <span className="text-xs font-bold" aria-hidden="true">
                    ·
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Kho báu +10 điểm, bẫy trừ 5 điểm. Tìm đủ 5 kho báu để kết thúc sớm.
      </p>
    </div>
  )
}
