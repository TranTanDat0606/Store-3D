import { Clock, Zap } from 'lucide-react'
import { cn } from '@/lib'

interface GameHudProps {
  left: number
  total: number
  score: number
  /** Optional round label (e.g. "Vòng 2/5"). */
  round?: string
}

/** Shared timer + score header for every mini game. */
export function GameHud({ left, total, score, round }: GameHudProps) {
  const pct = total > 0 ? Math.max(0, Math.min(100, (left / total) * 100)) : 0
  return (
    <div className="mb-3 space-y-2">
      <div className="flex items-center justify-between gap-3 text-xs font-semibold">
        <span className="text-muted-foreground inline-flex items-center gap-1.5">
          <Clock className="size-3.5" />
          {left}s
          {round ? <span className="text-muted-foreground/70">• {round}</span> : null}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-primary">
          <Zap className="size-3.5" />
          <span className="tabular-nums">{score}</span> điểm
        </span>
      </div>
      <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-200',
            pct > 30 ? 'bg-primary' : 'bg-destructive',
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
