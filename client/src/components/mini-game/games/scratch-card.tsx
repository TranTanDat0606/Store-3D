import { useCallback, useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { GameHud } from './game-hud'
import { useCountdown } from './use-countdown'
import type { GameComponentProps } from './types'

const W = 360
const H = 200

/** Scratch Card: reveal the hidden layer by scratching; 60% cleared ends the round. */
export function ScratchCard({ config, onGameEnd }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const strokesRef = useRef(0)
  const finishedRef = useRef(false)
  const [score, setScore] = useState(0)
  const [revealed, setRevealed] = useState(false)

  const finish = useCallback(
    (finalScore: number, meta?: Record<string, number>) => {
      if (finishedRef.current) return
      finishedRef.current = true
      setScore(finalScore)
      setRevealed(true)
      onGameEnd(finalScore, meta)
    },
    [onGameEnd],
  )

  const seconds = config.durationSeconds
  const left = useCountdown(seconds, () => finish(20, { cleared: 0 }), !revealed)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const gradient = ctx.createLinearGradient(0, 0, W, H)
    gradient.addColorStop(0, '#C8102E')
    gradient.addColorStop(0.5, '#E53950')
    gradient.addColorStop(1, '#8B5CF6')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.font = 'bold 20px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('CÀO ĐỂ MỞ QUÀ', W / 2, H / 2 - 6)
    ctx.font = '13px sans-serif'
    ctx.fillText('Dùng chuột hoặc ngón tay', W / 2, H / 2 + 20)
  }, [])

  const clearedFraction = () => {
    const canvas = canvasRef.current
    if (!canvas) return 0
    const ctx = canvas.getContext('2d')
    if (!ctx) return 0
    const data = ctx.getImageData(0, 0, W, H).data
    let clear = 0
    const step = 16 // sample every 4th pixel
    for (let i = 3; i < data.length; i += 4 * step) {
      if (data[i] < 40) clear += 1
    }
    return clear / (data.length / (4 * step))
  }

  const scratchAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    if (!canvas || finishedRef.current) return
    const rect = canvas.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width) * W
    const y = ((clientY - rect.top) / rect.height) * H
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.arc(x, y, 22, 0, Math.PI * 2)
    ctx.fill()
    strokesRef.current += 1

    if (strokesRef.current % 10 === 0) {
      const fraction = clearedFraction()
      if (fraction >= 0.6) {
        finish(Math.max(50, 60 + Math.round((left / seconds) * 40)), {
          cleared: Math.round(fraction * 100),
        })
      }
    }
  }

  return (
    <div className="w-full">
      <GameHud left={left} total={seconds} score={score} />
      <div className="relative overflow-hidden rounded-xl border border-border bg-gradient-to-br from-primary/15 via-accent/10 to-primary/5 p-3">
        <div className="relative mx-auto max-w-md select-none">
          <div className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed border-primary/40 bg-background/60 px-4 py-10 text-center">
            <Sparkles className="mb-2 size-8 text-primary" />
            <p className="text-base font-extrabold text-primary">
              {revealed ? 'Phần thưởng đã được xác nhận!' : 'Bạn đã cào mở thẻ'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {revealed
                ? 'Hệ thống đang xác nhận kết quả của bạn...'
                : 'Lớp phủ sẽ biến mất khi bạn cào đủ diện tích.'}
            </p>
          </div>
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="absolute inset-0 h-full w-full cursor-crosshair touch-none rounded-lg"
            style={{ display: revealed ? 'none' : 'block' }}
            onPointerDown={(event) => {
              drawingRef.current = true
              event.currentTarget.setPointerCapture(event.pointerId)
              scratchAt(event.clientX, event.clientY)
            }}
            onPointerMove={(event) => {
              if (drawingRef.current) scratchAt(event.clientX, event.clientY)
            }}
            onPointerUp={() => {
              drawingRef.current = false
            }}
            onPointerLeave={() => {
              drawingRef.current = false
            }}
          />
        </div>
      </div>
    </div>
  )
}
