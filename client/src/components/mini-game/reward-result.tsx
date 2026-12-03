import { useState } from 'react'
import { Check, Copy, Sparkles } from 'lucide-react'
import { cn, formatCurrency, formatDate } from '@/lib'
import type { GameReward } from '@/services/rewardApi'

export interface RewardResultProps {
  reward: GameReward
  /** Cosmetic score; shown muted, never as the headline. */
  score?: number
  /**
   * `card` frames the same content as the opened scratch card. The content is
   * identical — only the surrounding chrome changes.
   */
  variant?: 'plain' | 'card'
  className?: string
}

function prizeText(reward: GameReward) {
  return reward.type === 'percent'
    ? `GIẢM ${reward.value}%`
    : `GIẢM ${formatCurrency(reward.value)}`
}

/**
 * Single source of truth for "you won a voucher" UI.
 *
 * Order matters: title → prize → code → copy → conditions. The code appears
 * exactly once and every condition the server returned stays visible.
 */
export function RewardResult({ reward, score, variant = 'plain', className }: RewardResultProps) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reward.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard unavailable (permissions/insecure context): the code stays
      // selectable so the customer can still copy it manually. No fake success.
    }
  }

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-primary/30 bg-background p-4 sm:p-5',
        variant === 'card' &&
          'border-primary/40 bg-gradient-to-br from-primary/10 via-background to-accent/10 shadow-lg shadow-primary/10',
        className,
      )}
    >
      <div className="flex flex-col items-center text-center">
        <div className="mb-2 flex size-11 items-center justify-center rounded-full border border-primary/40 bg-primary/15 text-primary">
          <Sparkles className="size-5" />
        </div>
        <h3 className="text-base font-extrabold tracking-tight sm:text-lg">
          Chúc mừng! Bạn đã nhận được phần thưởng
        </h3>
        <p className="mt-1 text-2xl font-black text-primary sm:text-3xl">{prizeText(reward)}</p>
        {reward.label ? (
          <span className="mt-1 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
            Hạng: {reward.label}
          </span>
        ) : null}
      </div>

      <div className="mt-4 rounded-lg border border-primary/30 bg-card px-3 py-2.5">
        <p className="text-center font-mono text-lg font-extrabold tracking-[0.18em] text-primary sm:text-xl">
          {reward.code}
        </p>
      </div>

      <button
        type="button"
        onClick={() => void copy()}
        aria-live="polite"
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.99]"
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copied ? 'Đã sao chép' : 'Sao chép mã'}
      </button>

      <div className="mt-3 space-y-1 border-t border-border pt-3 text-center text-[11px] text-muted-foreground">
        <p>
          Hạn dùng: <strong className="font-semibold text-foreground">{formatDate(reward.expiresAt)}</strong>
          {' • '}
          {reward.minOrder > 0
            ? `Đơn tối thiểu ${formatCurrency(reward.minOrder)}`
            : 'Áp dụng cho đơn hàng tiếp theo'}
          {reward.maxDiscount ? ` • Tối đa ${formatCurrency(reward.maxDiscount)}` : ''}
        </p>
        <p>Mã đã được thêm vào Kho mã giảm giá của bạn.</p>
        {typeof score === 'number' ? <p className="text-muted-foreground/80">Điểm: {score}</p> : null}
      </div>
    </div>
  )
}
