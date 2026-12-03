import { Gift, PartyPopper, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatCurrency } from '@/lib'
import type { PendingPlay } from '@/services/rewardApi'
import chestImg from '@/assets/mini-game-chest.jpg'

interface MiniGameInviteDialogProps {
  pending: PendingPlay[]
  onPlayNow: (orderId: string) => void
  onPlayLater: () => void
  onClose: () => void
}

/**
 * Site-wide invitation shown when a completed order grants a mini-game play.
 *
 * The dialog only renders what the backend already decided — pressing
 * "Chơi sau" closes it without touching the entitlement, which stays available
 * through the navbar gift badge for the rest of the session and beyond.
 */
export function MiniGameInviteDialog({
  pending,
  onPlayNow,
  onPlayLater,
  onClose,
}: MiniGameInviteDialogProps) {
  const count = pending.length
  const first = pending[0]

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-lg">
        <div className="h-1 w-full bg-gradient-to-r from-transparent via-primary to-accent" />

        <div className="relative overflow-hidden bg-gradient-to-b from-muted/80 via-card to-background px-5 pt-6 pb-2 text-center sm:px-7">
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage: 'radial-gradient(var(--primary) 1px, transparent 1px)',
              backgroundSize: '16px 16px',
            }}
          />
          <div className="pointer-events-none absolute -top-20 left-1/2 h-52 w-52 -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />

          <div className="relative z-10 flex flex-col items-center">
            <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/15 px-3 py-1 text-[11px] font-bold tracking-wide text-accent uppercase">
              <PartyPopper className="size-3.5" />
              Quà tặng từ Ruby 3D
            </span>

            <div className="animate-in zoom-in-50 fade-in-0 relative mb-4 duration-500">
              <div className="absolute inset-0 -z-10 animate-pulse rounded-2xl bg-primary/30 blur-2xl" />
              <img
                src={chestImg}
                alt="Hộp quà mini-game"
                className="size-28 rounded-2xl border-2 border-primary/60 bg-background object-contain p-2 shadow-2xl sm:size-32"
              />
              <span className="absolute -top-1 -right-1 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                <Sparkles className="size-3.5" />
              </span>
            </div>

            <DialogHeader className="items-center gap-0 space-y-0 text-center">
              <DialogTitle className="text-lg font-extrabold sm:text-xl">
                Đơn hàng của bạn đã hoàn thành!
              </DialogTitle>
              <DialogDescription className="mt-2 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
                Chúc mừng! Đơn hàng của bạn đã hoàn thành. Bạn có một lượt tham gia Mini-game để
                nhận phần quà bất ngờ từ Ruby 3D Store.
              </DialogDescription>
            </DialogHeader>

            {count > 1 ? (
              <div className="mt-3 w-full rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-left">
                <p className="text-[13px] font-bold text-primary">
                  Bạn đang có {count} lượt chơi đang chờ
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {pending
                    .slice(0, 3)
                    .map((play) => play.orderCode)
                    .join(' • ')}
                  {count > 3 ? ` • +${count - 3}` : ''}
                </p>
              </div>
            ) : first ? (
              <p className="mt-3 text-[11px] text-muted-foreground">
                Đơn {first.orderCode} • {formatCurrency(first.total)}
              </p>
            ) : null}
          </div>
        </div>

        <DialogFooter className="flex-col-reverse gap-2 border-t border-border bg-background px-5 py-4 sm:flex-row sm:justify-center sm:px-7">
          <Button variant="outline" className="w-full font-semibold sm:w-auto" onClick={onPlayLater}>
            Chơi sau
          </Button>
          <Button
            className="w-full font-bold shadow-md shadow-primary/20 sm:w-auto"
            onClick={() => first && onPlayNow(first.orderId)}
          >
            <Gift className="size-4" />
            Chơi ngay
          </Button>
        </DialogFooter>

        <p className="bg-background pb-4 text-center text-[10.5px] text-muted-foreground">
          Lượt chơi được giữ trong tài khoản — bạn có thể quay lại bất cứ lúc nào.
        </p>
      </DialogContent>
    </Dialog>
  )
}
