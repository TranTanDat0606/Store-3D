import { useCallback, useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { GameHud } from './game-hud'
import { useCountdown } from './use-countdown'
import type { GameComponentProps } from './types'

const W = 360
const H = 200
const BRUSH = 42
const REVEAL_AT = 0.6

/**
 * Scratch Card: the coating is a real canvas layer that is erased along the
 * pointer path. Once 60% is cleared the rest fades out and the round completes;
 * the modal then renders the backend-confirmed voucher as the opened card.
 */
export function ScratchCard({ config, onGameEnd }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const lastPointRef = useRef<{ x: number; y: number } | null>(null)
  const finishedRef = useRef(false)
  const leftRef = useRef(config.durationSeconds)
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
    leftRef.current = left
  }, [left])

  // Paint the coating once: foil gradient, weave lines and the instruction.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const gradient = ctx.createLinearGradient(0, 0, W, H)
    gradient.addColorStop(0, '#C8102E')
    gradient.addColorStop(0.42, '#E53950')
    gradient.addColorStop(0.72, '#B91C1C')
    gradient.addColorStop(1, '#7C3AED')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, W, H)

    ctx.strokeStyle = 'rgba(255,255,255,0.10)'
    ctx.lineWidth = 1
    for (let x = -H; x < W; x += 14) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + H, H)
      ctx.stroke()
    }

    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.textAlign = 'center'
    ctx.font = 'bold 21px Inter, sans-serif'
    ctx.fillText('CÀO ĐỂ MỞ QUÀ', W / 2, H / 2 - 4)
    ctx.font = '12px Inter, sans-serif'
    ctx.fillStyle = 'rgba(255,255,255,0.82)'
    ctx.fillText('Dùng chuột hoặc ngón tay kéo trên thẻ', W / 2, H / 2 + 22)
  }, [])

  const clearedFraction = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return 0
    const ctx = canvas.getContext('2d')
    if (!ctx) return 0
    const data = ctx.getImageData(0, 0, W, H).data
    let clear = 0
    let total = 0
    const step = 16 // sample every 4th pixel
    for (let i = 3; i < data.length; i += 4 * step) {
      total += 1
      if (data[i] < 40) clear += 1
    }
    return total === 0 ? 0 : clear / total
  }, [])

  const openIfCleared = useCallback(() => {
    if (finishedRef.current) return
    const fraction = clearedFraction()
    if (fraction >= REVEAL_AT) {
      finish(Math.max(50, 60 + Math.round((leftRef.current / seconds) * 40)), {
        cleared: Math.round(fraction * 100),
      })
    }
  }, [clearedFraction, finish, seconds])

  useEffect(() => {
    if (revealed) return
    const id = window.setInterval(openIfCleared, 250)
    return () => window.clearInterval(id)
  }, [openIfCleared, revealed])

  const toPoint = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return {
      x: Math.max(0, Math.min(W, ((clientX - rect.left) / rect.width) * W)),
      y: Math.max(0, Math.min(H, ((clientY - rect.top) / rect.height) * H)),
    }
  }

  const strokeTo = (clientX: number, clientY: number, dot: boolean) => {
    const canvas = canvasRef.current
    if (!canvas || finishedRef.current) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const point = toPoint(clientX, clientY)
    ctx.globalCompositeOperation = 'destination-out'
    // The coating was painted with a translucent stroke style; destination-out
    // erases by the source alpha, so the eraser must be fully opaque or each
    // pass only fades the foil instead of removing it.
    ctx.strokeStyle = '#000'
    ctx.fillStyle = '#000'
    ctx.lineWidth = BRUSH
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    if (dot || !lastPointRef.current) {
      ctx.arc(point.x, point.y, BRUSH / 2, 0, Math.PI * 2)
    } else {
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y)
      ctx.lineTo(point.x, point.y)
    }
    ctx.stroke()
    if (dot) ctx.fill()
    lastPointRef.current = point
  }

  const stopDrawing = () => {
    drawingRef.current = false
    lastPointRef.current = null
    openIfCleared()
  }

  return (
    <div className="w-full">
      <GameHud left={left} total={seconds} score={score} />
      <div className="relative overflow-hidden rounded-xl border border-border bg-gradient-to-br from-primary/15 via-accent/10 to-primary/5 p-3">
        <div className="relative mx-auto h-52 max-w-md select-none sm:h-56">
          {/* Prize face — what the player sees through the cleared coating. */}
          <div className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-lg border border-primary/40 bg-gradient-to-br from-[#1F2937] via-[#111827] to-[#3F1D2B] px-4 text-center">
            <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(#F59E0B_1px,transparent_1px)] [background-size:18px_18px]" />
            <Sparkles className="relative mb-2 size-9 text-amber-300" />
            <p className="relative text-[11px] font-bold tracking-[0.3em] text-amber-200/80">
              RUBY 3D STORE
            </p>
            <p className="relative mt-1 text-lg font-black text-amber-100">
              {revealed ? 'Đang mở thẻ…' : 'PHẦN THƯỞNG BÍ MẬT'}
            </p>
            <p className="relative mt-1 text-[11px] text-amber-100/70">
              {revealed
                ? 'Hệ thống đang xác nhận phần thưởng của bạn.'
                : 'Cào lớp phủ để lộ phần thưởng bên dưới.'}
            </p>
          </div>
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            aria-label="Lớp phủ thẻ cào"
            className="absolute inset-0 h-full w-full cursor-crosshair touch-none rounded-lg transition-opacity duration-300"
            style={{
              opacity: revealed ? 0 : 1,
              pointerEvents: revealed ? 'none' : 'auto',
            }}
            onPointerDown={(event) => {
              if (finishedRef.current) return
              drawingRef.current = true
              event.currentTarget.setPointerCapture(event.pointerId)
              lastPointRef.current = null
              strokeTo(event.clientX, event.clientY, true)
            }}
            onPointerMove={(event) => {
              if (drawingRef.current) strokeTo(event.clientX, event.clientY, false)
            }}
            onPointerUp={stopDrawing}
            onPointerCancel={stopDrawing}
            onPointerLeave={() => {
              if (drawingRef.current) stopDrawing()
            }}
          />
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Cào mở trên 60% diện tích để lật thẻ. Phần thưởng do hệ thống xác nhận.
      </p>
    </div>
  )
}
