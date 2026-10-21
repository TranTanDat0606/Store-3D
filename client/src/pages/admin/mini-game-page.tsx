import { lazy, Suspense, useState } from 'react'
import { Play, CheckCircle, Loader2, Gamepad2, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

/**
 * PLAN 6 T8 — Mini-game Admin (Store3D Full Rebuild).
 *
 * SERVER CONTRACT & ARCHITECTURE DECISION (decision #2):
 * - Test-play = KEPT and drives real `/rewards/game/test-start` & `/rewards/game/complete`
 *   endpoints via `MiniGameModal` (unlimited admin test games without order requirement).
 * - Mini-game reward tiers table is intentionally OMITTED because `REWARD_TIERS`
 *   (Bronze/Silver/Gold/Diamond discount values & point boundaries) are hardcoded
 *   server-side in `rewardService.ts:16-25` without a configuration/mutation API.
 *   Rendering an editable table on the client would create a false affordance of
 *   editable tiers. Reported as a server-addendum candidate.
 */

const MiniGameModal = lazy(() =>
  import('@/components/mini-game/mini-game-modal').then((m) => ({
    default: m.MiniGameModal,
  }))
)

const GAMES = [
  {
    id: 'miu9-future-run',
    name: 'MIU-9 Future Run',
    description: 'Trò chơi chạy bộ vô hạn 2D Canvas cyberpunk. Người chơi điều khiển MIU-9 bắn hạ chướng ngại vật để tích lũy điểm đổi mã giảm giá.',
    image: '/game-thumbnail.svg',
    status: 'active' as const,
  },
]

export default function AdminMiniGamePage() {
  useDocumentTitle('Mini Game')
  const [gameOpen, setGameOpen] = useState(false)

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Quản lý Mini Game</h1>
          <p className="text-sm text-muted-foreground">
            Kiểm thử tương tác và cấu hình cơ chế phần thưởng trò chơi tích hợp.
          </p>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((game) => (
          <Card key={game.id} className="overflow-hidden border-border bg-card/60 backdrop-blur-sm">
            <div className="aspect-video overflow-hidden bg-muted/40 relative flex items-center justify-center border-b border-border">
              <Gamepad2 className="size-16 text-primary/30" />
            </div>
            <CardHeader className="p-4 pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-semibold">{game.name}</CardTitle>
                <Badge variant="outline" className="border-success/30 bg-success/10 text-success gap-1 text-xs">
                  <CheckCircle className="size-3" />
                  Đang hoạt động
                </Badge>
              </div>
              <CardDescription className="text-xs text-muted-foreground line-clamp-2">
                {game.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2">
              <div className="flex items-center justify-between border-t border-border/60 pt-3">
                <span className="text-xs text-muted-foreground">Chế độ kiểm thử Admin</span>
                <Button
                  size="sm"
                  onClick={() => setGameOpen(true)}
                  className="min-h-9 gap-1.5 font-medium"
                >
                  <Play className="size-3.5" />
                  Chơi thử nghiệm
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Honest architecture disclosure card */}
      <Card className="border-border/60 bg-muted/20">
        <CardContent className="flex items-start gap-3 p-4">
          <Info className="size-5 shrink-0 text-primary mt-0.5" />
          <div className="space-y-1 text-xs text-muted-foreground leading-relaxed">
            <p className="font-semibold text-foreground">Cơ chế phát thưởng tự động (REWARD_TIERS)</p>
            <p>
              Hệ thống xếp hạng và cấp mã giảm giá tự động được quản lý trực tiếp tại máy chủ (theo các mốc điểm 50 / 60 / 100 điểm tương ứng các voucher Đồng / Bạc / Vàng / Kim Cương). Để đảm bảo tính toàn vẹn kinh doanh, các thông số này không thể tùy biến từ giao diện người dùng nếu chưa có API cấu hình bảo mật.
            </p>
          </div>
        </CardContent>
      </Card>

      <Suspense
        fallback={
          <div className="flex items-center justify-center py-8">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        }
      >
        <MiniGameModal open={gameOpen} onOpenChange={setGameOpen} />
      </Suspense>
    </div>
  )
}
