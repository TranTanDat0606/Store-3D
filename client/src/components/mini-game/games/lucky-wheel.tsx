import { useCallback, useRef, useState } from 'react'
import { Disc3 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GameHud } from './game-hud'
import { useCountdown } from './use-countdown'
import type { GameComponentProps } from './types'

const SEGMENTS = [
  { label: 'Chúc may mắn', color: '#EF4444' },
  { label: 'Quà nhỏ', color: '#F59E0B' },
  { label: 'Rất tốt', color: '#10B981' },
  { label: 'Thêm lượt', color: '#3B82F6' },
  { label: 'Quà lớn', color: '#8B5CF6' },
  { label: 'Điểm thưởng', color: '#EC4899' },
  { label: 'Cơ hội', color: '#14B8A6' },
  { label: 'Đặc biệt', color: '#C8102E' },
]

const SEGMENT_ANGLE = 360 / SEGMENTS.length

/** Lucky Wheel: one spin, the visual segment is cosmetic (server owns the reward). */
export function LuckyWheel({ config, onGameEnd }: GameComponentProps) {
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const finishedRef = useRef(false)
  const rotationRef = useRef(0)

  const finish = useCallback(
    (finalScore: number, meta?: Record<string, number>) => {
      if (finishedRef.current) return
      finishedRef.current = true
      setScore(finalScore)
      setResult(finalScore)
      onGameEnd(finalScore, meta)
    },
    [onGameEnd],
  )

  const left = useCountdown(config.durationSeconds, () => finish(0, { spun: 0 }), !spinning && result === null)

  const spin = () => {
    if (spinning || result !== null) return
    setSpinning(true)
    const target = rotation + 360 * (4 + Math.random() * 2) + Math.random() * 360
    rotationRef.current = target
    setRotation(target)
    window.setTimeout(() => {
      const index = Math.floor(((360 - (target % 360)) % 360) / SEGMENT_ANGLE)
      setSpinning(false)
      finish(60 + (SEGMENTS.length - index) * 5, { segment: index })
    }, 4200)
  }

  return (
    <div className="w-full">
      <GameHud left={left} total={config.durationSeconds} score={score} />
      <div className="relative mx-auto flex max-w-sm flex-col items-center gap-4 py-2">
        {/* Pointer */}
        <div className="absolute top-0 z-20 -translate-y-1 h-0 w-0 border-x-[10px] border-t-[16px] border-x-transparent border-t-primary" />
        <div className="relative mt-4 size-56 sm:size-64">
          <div
            className="absolute inset-0 rounded-full border-4 border-primary/60 shadow-xl transition-transform duration-[4200ms] ease-[cubic-bezier(0.12,0.8,0.12,1)]"
            style={{
              transform: `rotate(${rotation}deg)`,
              background: `conic-gradient(${SEGMENTS.map(
                (s, i) => `${s.color} ${i * SEGMENT_ANGLE}deg ${(i + 1) * SEGMENT_ANGLE}deg`,
              ).join(', ')})`,
            }}
          >
            {SEGMENTS.map((segment, i) => (
              <span
                key={segment.label}
                className="absolute left-1/2 top-1/2 origin-left text-[9px] font-bold text-white drop-shadow"
                style={{
                  transform: `rotate(${i * SEGMENT_ANGLE + SEGMENT_ANGLE / 2}deg) translateX(34px)`,
                }}
              >
                {segment.label}
              </span>
            ))}
          </div>
          <div className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-primary/60 bg-background shadow-lg">
            <Disc3 className="size-6 text-primary" />
          </div>
        </div>

        {result === null ? (
          <Button onClick={spin} disabled={spinning} className="min-w-36 font-bold">
            {spinning ? 'Đang quay...' : 'Quay'}
          </Button>
        ) : (
          <p className="text-sm font-semibold text-primary">Bánh xe đã dừng — đang xác nhận kết quả...</p>
        )}
      </div>
    </div>
  )
}
