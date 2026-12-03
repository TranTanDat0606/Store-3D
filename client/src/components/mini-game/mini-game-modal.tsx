import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useGameSession } from '@/hooks/useGameSession'
import { useAuth } from '@/contexts/AuthContext'
import { usePublicSettings } from '@/hooks/usePublicSettings'
import { rewardApi, type OrderGameState } from '@/services/rewardApi'
import { getErrorMessage } from '@/services/apiClient'
import { getGameComponent } from './games/registry'
import { RewardResult } from './reward-result'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  FlaskConical,
  Gamepad2,
  Gift,
  Loader2,
  Phone,
  RotateCcw,
  Sparkles,
  X,
  Zap,
} from 'lucide-react'
import chestImg from '@/assets/mini-game-chest.jpg'
/** Orbitron accents only (Latin/numeric) — per design system. */
const ORBITRON = { fontFamily: "'Orbitron', sans-serif" }

interface MiniGameModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  orderId?: string
  /** Admin preview of one specific game (including disabled/locked ones). */
  testGameKey?: string
  /**
   * Skip the intro and start the assigned game immediately. Used by the global
   * "Chơi ngay" invitation so the customer lands straight in the game.
   */
  autoStart?: boolean
}

const SKIP_MESSAGES: Record<string, string> = {
  'no-reward-tier': 'Lần này bạn chưa trúng thưởng. Hẹn bạn ở đơn hàng tiếp theo!',
  'stock-exhausted': 'Phần thưởng của hạng này đã hết số lượng. Hẹn bạn lần sau!',
  'no-available-tier': 'Hiện chưa có phần thưởng khả dụng cho trò chơi này.',
  'test-play': 'Chế độ thử nghiệm của quản trị viên — không phát voucher.',
}

/**
 * Customer mini-game entry point.
 *
 * The server assigns the game, decides the reward tier at session start and
 * mints the voucher on completion — this dialog only renders the assigned game
 * and displays the server response. A customer can never pick or re-roll a game
 * for an order.
 */
export function MiniGameModal({
  open,
  onOpenChange,
  orderId,
  testGameKey,
  autoStart = false,
}: MiniGameModalProps) {
  const session = useGameSession()
  const { user } = useAuth()
  const { settings } = usePublicSettings()
  const navigate = useNavigate()
  const isAdmin = user?.role === 'admin'
  const hotline = settings.hotline?.trim()
  const supportHours = settings.supportHours?.trim()

  const [orderState, setOrderState] = useState<OrderGameState | null>(null)
  const [loadingState, setLoadingState] = useState(false)
  const [stateError, setStateError] = useState<string | null>(null)

  const triggerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (open) {
      triggerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
    }
  }, [open])

  // Load the order's play state every time the dialog opens.
  useEffect(() => {
    if (!open) return
    setOrderState(null)
    setStateError(null)
    session.reset()
    if (!orderId) {
      if (!isAdmin) setStateError('Bạn cần một đơn hàng đã hoàn tất để chơi mini-game.')
      return
    }
    let cancelled = false
    setLoadingState(true)
    rewardApi
      .orderGameState(orderId)
      .then((state) => {
        if (!cancelled) setOrderState(state)
      })
      .catch((error) => {
        if (!cancelled) setStateError(getErrorMessage(error))
      })
      .finally(() => {
        if (!cancelled) setLoadingState(false)
      })
    return () => {
      cancelled = true
    }
    // session.reset is stable (useCallback with no deps)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, orderId, isAdmin])

  useEffect(() => {
    if (!open) session.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const handleStart = useCallback(async () => {
    if (orderId) {
      await session.startGame(orderId)
    } else if (isAdmin) {
      await session.startTestGame(testGameKey)
    }
  }, [orderId, isAdmin, session, testGameKey])

  const autoStartedRef = useRef(false)

  // "Chơi ngay": jump straight into the game once the eligibility check
  // confirms an available play. Guarded so a re-render never starts twice.
  useEffect(() => {
    if (!open) {
      autoStartedRef.current = false
      return
    }
    if (!autoStart || autoStartedRef.current) return
    if (loadingState || stateError || !orderState?.eligible) return
    if (session.status !== 'idle') return
    autoStartedRef.current = true
    void handleStart()
  }, [open, autoStart, loadingState, stateError, orderState, session.status, handleStart])

  // Announce a consumed play so the global badge/invite refresh immediately
  // instead of waiting for the next poll.
  useEffect(() => {
    if (session.status === 'done') {
      window.dispatchEvent(new CustomEvent('minigame:played', { detail: { orderId } }))
    }
  }, [session.status, orderId])

  const goToCoupons = useCallback(() => {
    onOpenChange(false)
    navigate('/tai-khoan/ma-giam-gia')
  }, [navigate, onOpenChange])

  const GameComponent = getGameComponent(session.game?.key ?? orderState?.play?.game?.key)
  const isStarting = session.status === 'starting'
  const isCompleting = session.status === 'completing'
  const isPlaying = session.status === 'playing'
  const isDone = session.status === 'done'
  const error = stateError ?? session.error

  const storedResult = orderState?.play?.result ?? null
  const result = session.result ?? storedResult
  const assignedGame = session.game ?? orderState?.play?.game ?? result?.game ?? null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-modal="true"
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (triggerRef.current?.isConnected) triggerRef.current.focus()
          triggerRef.current = null
        }}
        className="gap-0 max-h-[92vh] scroll-slim overflow-y-auto rounded-xl border-border bg-card p-0 shadow-2xl sm:max-w-2xl"
      >
        <div className="h-1 w-full bg-gradient-to-r from-transparent via-primary to-accent" />

        <div className="flex items-center justify-between border-b border-border bg-background/60 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-muted text-primary shadow-inner">
              <Gamepad2 className="size-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-base font-bold tracking-tight sm:text-lg">
                  Mini-game nhận thưởng
                </DialogTitle>
                <span
                  className="rounded-full border border-accent/30 bg-accent/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-accent"
                  style={ORBITRON}
                >
                  LIVE BONUS
                </span>
              </div>
              <DialogDescription className="text-xs text-muted-foreground">
                Mỗi đơn hoàn tất được chơi 1 lần • Trò chơi do hệ thống chọn ngẫu nhiên
              </DialogDescription>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            title="Đóng modal"
            aria-label="Đóng modal"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          {loadingState ? (
            <div className="flex flex-col items-center gap-3 py-10">
              <Loader2 className="size-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Đang kiểm tra lượt chơi...</p>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-center">
              <AlertCircle className="mx-auto mb-2 size-6 text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => onOpenChange(false)}>
                Đóng
              </Button>
            </div>
          ) : isStarting || isCompleting ? (
            <div className="flex flex-col items-center gap-3 py-10">
              <Loader2 className="size-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                {isStarting
                  ? 'Hệ thống đang chọn trò chơi cho bạn...'
                  : assignedGame?.key === 'scratch-card'
                    ? 'Đang mở thẻ…'
                    : 'Đang xác nhận kết quả...'}
              </p>
            </div>
          ) : isPlaying && assignedGame ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-gradient-to-b from-muted/70 to-background p-3 sm:p-4">
                <div className="mb-3 flex items-center gap-2">
                  <Sparkles className="size-4 text-primary" />
                  <div>
                    <p className="text-sm font-bold">{assignedGame.name}</p>
                    <p className="text-[11px] text-muted-foreground">{assignedGame.description}</p>
                  </div>
                </div>
                {GameComponent ? (
                  <GameComponent
                    config={assignedGame.config}
                    onGameEnd={(score, meta) => void session.completeGame(score, meta)}
                  />
                ) : (
                  <p className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive">
                    Trò chơi này chưa được hỗ trợ trên phiên bản hiện tại. Vui lòng thử lại sau.
                  </p>
                )}
              </div>
              {assignedGame.config.instructions.length > 0 && (
                <ul className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                  {assignedGame.config.instructions.map((line) => (
                    <li key={line} className="flex items-start gap-1.5">
                      <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
                      {line}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : isDone && result ? (
            result.reward ? (
              <RewardResult
                reward={result.reward}
                score={result.score}
                variant={assignedGame?.key === 'scratch-card' ? 'card' : 'plain'}
              />
            ) : (
              <div className="rounded-xl border border-border bg-background p-6 text-center">
                <Gift className="mx-auto mb-2 size-8 text-muted-foreground" />
                <p className="text-sm font-semibold">
                  {result.rewardSkipped === 'test-play'
                    ? 'Đã hoàn tất lượt chơi thử.'
                    : 'Chưa trúng lần này'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {SKIP_MESSAGES[result.rewardSkipped ?? ''] ?? 'Chúc bạn may mắn ở đơn hàng tiếp theo!'}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Điểm ghi nhận: <strong className="text-foreground">{result.score}</strong>
                </p>
              </div>
            )
          ) : orderState?.reason === 'already-played' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-background p-5 text-center">
                <Check className="mx-auto mb-2 size-8 text-primary" />
                <p className="text-sm font-bold">Bạn đã dùng lượt chơi của đơn hàng này.</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Mỗi đơn hoàn tất chỉ được chơi một lần duy nhất.
                </p>
              </div>
              {storedResult?.reward ? (
                <RewardResult reward={storedResult.reward} score={storedResult.score} />
              ) : null}
            </div>
          ) : orderState?.reason === 'order-not-completed' ? (
            <div className="rounded-xl border border-border bg-background p-6 text-center">
              <Clock className="mx-auto mb-2 size-8 text-muted-foreground" />
              <p className="text-sm font-semibold">Đơn hàng chưa hoàn tất</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Bạn có thể chơi mini-game ngay sau khi đơn hàng được giao thành công.
              </p>
            </div>
          ) : (
            /* INTRO — eligible order, expired session, or admin test play */
            <>
              <div className="relative overflow-hidden rounded-xl border border-border bg-gradient-to-b from-muted/80 via-card to-background p-5 text-center sm:p-6">
                <div
                  className="pointer-events-none absolute inset-0 opacity-20"
                  style={{
                    backgroundImage: 'radial-gradient(var(--primary) 1px, transparent 1px)',
                    backgroundSize: '16px 16px',
                  }}
                />
                <div className="pointer-events-none absolute -top-16 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
                <div className="relative z-10 flex flex-col items-center">
                  {!orderId && isAdmin ? (
                    <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-700">
                      <FlaskConical className="size-3.5" />
                      Chế độ thử nghiệm — không phát voucher
                    </span>
                  ) : null}
                  <div className="group relative mb-4 size-28 overflow-hidden rounded-2xl border-2 border-primary/70 bg-background p-2 shadow-2xl sm:size-32">
                    <img
                      src={chestImg}
                      alt="Hộp quà bí ẩn phát sáng"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <h3 className="text-base font-extrabold sm:text-lg">
                    {testGameKey
                      ? 'Chơi thử trò chơi đã chọn'
                      : 'Hệ thống sẽ chọn ngẫu nhiên 1 trong 6 trò chơi'}
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-muted-foreground">
                    Bạn không thể chọn hay đổi trò chơi. Mỗi đơn hàng hoàn tất chỉ có một lượt chơi
                    và tối đa một voucher.
                  </p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2 text-[11px] text-muted-foreground">
                    <span className="rounded-full border border-border bg-background px-2.5 py-1">
                      Vòng quay may mắn
                    </span>
                    <span className="rounded-full border border-border bg-background px-2.5 py-1">
                      Thẻ cào
                    </span>
                    <span className="rounded-full border border-border bg-background px-2.5 py-1">
                      Ghép cặp
                    </span>
                    <span className="rounded-full border border-border bg-background px-2.5 py-1">
                      Đập chuột
                    </span>
                    <span className="rounded-full border border-border bg-background px-2.5 py-1">
                      Hứng quà
                    </span>
                    <span className="rounded-full border border-border bg-background px-2.5 py-1">
                      Đào kho báu
                    </span>
                  </div>
                  {orderState?.reason === 'session-expired' ? (
                    <p className="mt-3 text-xs font-semibold text-amber-600">
                      Phiên chơi trước đã hết hạn — bạn có thể bắt đầu lại.
                    </p>
                  ) : null}
                  <Button onClick={() => void handleStart()} className="mt-5 min-w-44 font-bold">
                    <Zap className="size-4" />
                    {orderId ? 'Nhận trò chơi & bắt đầu' : 'Bắt đầu chơi thử'}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-border bg-background px-6 py-4 sm:flex-row">
          {hotline ? (
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Phone className="size-3 text-muted-foreground/60" />
              <span>
                Hotline: <strong className="font-semibold text-foreground">{hotline}</strong>
                {supportHours ? ` (${supportHours})` : ''}
              </span>
            </div>
          ) : (
            <div />
          )}
          <div className="flex w-full items-center gap-3 sm:w-auto">
            <Button
              variant="outline"
              className="flex-1 text-xs font-semibold sm:flex-none"
              onClick={() => onOpenChange(false)}
            >
              {orderId ? 'Về đơn hàng' : 'Đóng'}
            </Button>
            {result?.reward ? (
              <Button
                className="flex-1 text-xs font-bold shadow-md shadow-primary/20 sm:flex-none"
                onClick={goToCoupons}
              >
                Xem mã giảm giá
                <ArrowRight className="size-4" />
              </Button>
            ) : orderState?.reason === 'session-expired' ? (
              <Button
                className="flex-1 text-xs font-bold sm:flex-none"
                onClick={() => void handleStart()}
              >
                <RotateCcw className="size-4" />
                Chơi lại
              </Button>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
