import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Cog,
  Disc3,
  Gamepad2,
  Gift,
  LayoutGrid,
  Loader2,
  Lock,
  PauseCircle,
  Play,
  Plus,
  RefreshCw,
  Target,
  Ticket,
  Trash2,
  TrendingUp,
  Zap,
} from 'lucide-react'
import {
  miniGameApi,
  type AdminMiniGame,
  type AdminRewardTier,
  type MiniGameStatus,
  type RewardTierPayload,
  type RewardTierType,
} from '@/services/miniGameApi'
import type { AssignedGameConfig } from '@/services/rewardApi'
import { getErrorMessage } from '@/services/apiClient'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatCurrency } from '@/lib'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

/**
 * Admin mini-game console.
 *
 * The server is the single source of truth: it owns the six seeded games, the
 * random assignment pool, the weighted reward draw and the voucher mint.
 * This page only exposes the real admin contracts (`/admin/mini-games`):
 *   GET  /                    → games + tiers + derived statistics
 *   PATCH /:key/status        → active | disabled | locked (+ note)
 *   PUT  /:key/config         → duration / target / max / instructions
 *   PUT  /:key/rewards        → full tier replacement (probabilities, caps…)
 *
 * Reward tiers are probability-based. Active tiers must total 100% (±0.01) —
 * the client mirrors the server rule so mistakes surface before saving.
 */

const MiniGameModal = lazy(() =>
  import('@/components/mini-game/mini-game-modal').then((m) => ({
    default: m.MiniGameModal,
  }))
)

const GAME_ICONS: Record<string, typeof Gamepad2> = {
  Disc3,
  Ticket,
  LayoutGrid,
  Target,
  Gift,
  Zap,
}

/**
 * Local 16:9 illustration per game (one shared visual language, distinct
 * mechanic on each card). Served from `public/` so no external URL can break;
 * `FALLBACK_ILLUSTRATION` covers a missing/failed asset.
 */
const GAME_ILLUSTRATIONS: Record<string, string> = {
  'lucky-wheel': '/assets/mini-games/lucky-wheel.svg',
  'scratch-card': '/assets/mini-games/scratch-card.svg',
  'memory-match': '/assets/mini-games/memory-match.svg',
  'whack-a-mole': '/assets/mini-games/whack-a-mole.svg',
  'catch-gifts': '/assets/mini-games/catch-gifts.svg',
  'treasure-hunt': '/assets/mini-games/treasure-hunt.svg',
  'quick-reaction': '/assets/mini-games/quick-reaction.svg',
}

const FALLBACK_ILLUSTRATION = '/game-thumbnail.svg'

const STATUS_LABEL: Record<MiniGameStatus, string> = {
  active: 'Đang hoạt động',
  disabled: 'Tạm tắt',
  locked: 'Đã khóa',
}

const STATUS_CLASS: Record<MiniGameStatus, string> = {
  active: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  disabled: 'border-amber-300 bg-amber-50 text-amber-700',
  locked: 'border-rose-300 bg-rose-50 text-rose-700',
}

const PROBABILITY_TOLERANCE = 0.01

interface ConfigDraft {
  durationSeconds: string
  targetScore: string
  maxScore: string
  instructions: string
}

interface TierDraft {
  key: string
  label: string
  probability: string
  type: RewardTierType
  value: string
  minOrder: string
  maxDiscount: string
  validDays: string
  stock: string
  active: boolean
}

function configDraftFrom(config: AssignedGameConfig): ConfigDraft {
  return {
    durationSeconds: String(config.durationSeconds),
    targetScore: String(config.targetScore),
    maxScore: String(config.maxScore),
    instructions: config.instructions.join('\n'),
  }
}

function tierDraftFrom(tier: AdminRewardTier): TierDraft {
  return {
    key: tier.key,
    label: tier.label,
    probability: String(tier.probability),
    type: tier.type,
    value: String(tier.value),
    minOrder: String(tier.minOrder),
    maxDiscount: tier.maxDiscount === null ? '' : String(tier.maxDiscount),
    validDays: String(tier.validDays),
    stock: tier.stock === null ? '' : String(tier.stock),
    active: tier.active,
  }
}

function isBlank(value: string) {
  return value.trim() === ''
}

function toNumber(value: string): number {
  return isBlank(value) ? Number.NaN : Number(value)
}

function isInteger(value: number) {
  return Number.isInteger(value)
}

/** Shared numeric input at 11px label density. */
function FieldLabel({ children }: { children: ReactNode }) {
  return <Label className="text-xs font-semibold text-muted-foreground">{children}</Label>
}

export default function AdminMiniGamePage() {
  useDocumentTitle('Mini Game')
  const [games, setGames] = useState<AdminMiniGame[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [testOpen, setTestOpen] = useState(false)
  /** null = random active game; a key = explicit preview of that card's game. */
  const [testGameKey, setTestGameKey] = useState<string | null>(null)

  const [statusGame, setStatusGame] = useState<AdminMiniGame | null>(null)
  const [statusDraft, setStatusDraft] = useState<{ status: MiniGameStatus; note: string }>({
    status: 'active',
    note: '',
  })
  const [statusSaving, setStatusSaving] = useState(false)

  const [editGame, setEditGame] = useState<AdminMiniGame | null>(null)
  const [configDraft, setConfigDraft] = useState<ConfigDraft | null>(null)
  const [tierDrafts, setTierDrafts] = useState<TierDraft[]>([])
  const [formError, setFormError] = useState<string | null>(null)
  const [savingConfig, setSavingConfig] = useState(false)
  const [savingTiers, setSavingTiers] = useState(false)

  const load = useCallback(async (soft = false) => {
    if (soft) setRefreshing(true)
    else setLoading(true)
    setLoadError(null)
    try {
      const data = await miniGameApi.list()
      setGames(data)
    } catch (error) {
      setLoadError(getErrorMessage(error))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const totals = useMemo(() => {
    return games.reduce(
      (acc, game) => ({
        active: acc.active + (game.status === 'active' ? 1 : 0),
        plays: acc.plays + game.stats.plays,
        wins: acc.wins + game.stats.wins,
        vouchers: acc.vouchers + game.stats.vouchersIssued,
      }),
      { active: 0, plays: 0, wins: 0, vouchers: 0 }
    )
  }, [games])

  const activeProbability = useMemo(() => {
    return tierDrafts
      .filter((tier) => tier.active)
      .reduce((sum, tier) => sum + (isBlank(tier.probability) ? 0 : Number(tier.probability)), 0)
  }, [tierDrafts])

  const probabilityOk = Math.abs(activeProbability - 100) <= PROBABILITY_TOLERANCE

  const openStatus = (game: AdminMiniGame) => {
    setStatusGame(game)
    setStatusDraft({ status: game.status, note: game.statusNote })
  }

  const openEdit = (game: AdminMiniGame) => {
    setEditGame(game)
    setConfigDraft(configDraftFrom(game.config))
    setTierDrafts(game.tiers.map(tierDraftFrom))
    setFormError(null)
  }

  const saveStatus = async () => {
    if (!statusGame) return
    setStatusSaving(true)
    try {
      await miniGameApi.updateStatus(statusGame.key, statusDraft.status, statusDraft.note.trim() || undefined)
      toast.success(`Đã cập nhật trạng thái: ${STATUS_LABEL[statusDraft.status]}`)
      setStatusGame(null)
      await load(true)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setStatusSaving(false)
    }
  }

  const validateConfig = (draft: ConfigDraft): string | null => {
    const duration = toNumber(draft.durationSeconds)
    const target = toNumber(draft.targetScore)
    const max = toNumber(draft.maxScore)
    if (!isInteger(duration) || duration < 10 || duration > 300) {
      return 'Thời lượng phải là số nguyên trong khoảng 10–300 giây.'
    }
    if (!isInteger(target) || target < 1 || target > 10_000) {
      return 'Điểm mục tiêu phải là số nguyên trong khoảng 1–10000.'
    }
    if (!isInteger(max) || max < 1 || max > 10_000) {
      return 'Điểm tối đa phải là số nguyên trong khoảng 1–10000.'
    }
    if (max < target) return 'Điểm tối đa phải lớn hơn hoặc bằng điểm mục tiêu.'
    const lines = draft.instructions
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length > 8) return 'Tối đa 8 dòng hướng dẫn.'
    if (lines.some((line) => line.length > 240)) return 'Mỗi dòng hướng dẫn tối đa 240 ký tự.'
    return null
  }

  const validateTiers = (drafts: TierDraft[]): string | null => {
    if (drafts.length === 0) return 'Cần ít nhất một hạng phần thưởng.'
    if (drafts.length > 20) return 'Tối đa 20 hạng phần thưởng.'
    const keys = new Set<string>()
    for (const tier of drafts) {
      if (isBlank(tier.key)) return 'Mã hạng không được để trống.'
      if (tier.key.trim().length > 40) return 'Mã hạng tối đa 40 ký tự.'
      if (keys.has(tier.key.trim())) return `Mã hạng "${tier.key}" bị trùng.`
      keys.add(tier.key.trim())
      if (isBlank(tier.label)) return 'Tên hạng không được để trống.'
      if (tier.label.trim().length > 80) return 'Tên hạng tối đa 80 ký tự.'
      const probability = toNumber(tier.probability)
      if (!Number.isFinite(probability) || probability < 0 || probability > 100) {
        return `Xác suất của "${tier.label}" phải trong khoảng 0–100%.`
      }
      const value = toNumber(tier.value)
      if (!Number.isFinite(value) || value < 0) {
        return `Giá trị giảm của "${tier.label}" không hợp lệ.`
      }
      if (tier.type === 'percent' && value > 100) {
        return `Giá trị % của "${tier.label}" không được vượt quá 100.`
      }
      const minOrder = toNumber(tier.minOrder)
      if (!Number.isFinite(minOrder) || minOrder < 0) {
        return `Đơn tối thiểu của "${tier.label}" không hợp lệ.`
      }
      if (!isBlank(tier.maxDiscount)) {
        const maxDiscount = toNumber(tier.maxDiscount)
        if (!Number.isFinite(maxDiscount) || maxDiscount < 0) {
          return `Mức giảm tối đa của "${tier.label}" không hợp lệ.`
        }
      }
      const validDays = toNumber(tier.validDays)
      if (!isInteger(validDays) || validDays < 1 || validDays > 365) {
        return `Số ngày hiệu lực của "${tier.label}" phải trong khoảng 1–365.`
      }
      if (!isBlank(tier.stock)) {
        const stock = toNumber(tier.stock)
        if (!isInteger(stock) || stock < 0) {
          return `Số lượng của "${tier.label}" phải là số nguyên không âm.`
        }
      }
    }
    const activeTotal = drafts
      .filter((tier) => tier.active)
      .reduce((sum, tier) => sum + (isBlank(tier.probability) ? 0 : Number(tier.probability)), 0)
    if (Math.abs(activeTotal - 100) > PROBABILITY_TOLERANCE) {
      return `Tổng xác suất các hạng đang bật phải bằng 100% (hiện tại ${activeTotal.toFixed(2)}%).`
    }
    return null
  }

  const saveConfig = async () => {
    if (!editGame || !configDraft) return
    const error = validateConfig(configDraft)
    if (error) {
      setFormError(error)
      return
    }
    setFormError(null)
    setSavingConfig(true)
    try {
      const lines = configDraft.instructions
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
      await miniGameApi.updateConfig(editGame.key, {
        durationSeconds: Number(configDraft.durationSeconds),
        targetScore: Number(configDraft.targetScore),
        maxScore: Number(configDraft.maxScore),
        instructions: lines,
      })
      toast.success('Đã lưu cấu hình trò chơi')
      setEditGame(null)
      await load(true)
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setSavingConfig(false)
    }
  }

  const saveTiers = async () => {
    if (!editGame) return
    const error = validateTiers(tierDrafts)
    if (error) {
      setFormError(error)
      return
    }
    setFormError(null)
    setSavingTiers(true)
    try {
      const payload: RewardTierPayload[] = tierDrafts.map((tier) => ({
        key: tier.key.trim(),
        label: tier.label.trim(),
        probability: Number(tier.probability),
        type: tier.type,
        value: Number(tier.value),
        minOrder: Number(tier.minOrder),
        maxDiscount: isBlank(tier.maxDiscount) ? null : Number(tier.maxDiscount),
        validDays: Number(tier.validDays),
        stock: isBlank(tier.stock) ? null : Number(tier.stock),
        active: tier.active,
      }))
      await miniGameApi.updateRewards(editGame.key, payload)
      toast.success('Đã lưu cấu hình phần thưởng')
      setEditGame(null)
      await load(true)
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setSavingTiers(false)
    }
  }

  const updateTier = (index: number, patch: Partial<TierDraft>) => {
    setTierDrafts((current) =>
      current.map((tier, i) => (i === index ? { ...tier, ...patch } : tier))
    )
  }

  const addTier = () => {
    setTierDrafts((current) => [
      ...current,
      {
        key: `tier-${current.length + 1}`,
        label: `Hạng ${current.length + 1}`,
        probability: '0',
        type: 'percent',
        value: '5',
        minOrder: '0',
        maxDiscount: '',
        validDays: '14',
        stock: '',
        active: true,
      },
    ])
  }

  const removeTier = (index: number) => {
    setTierDrafts((current) => current.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-[#111827] lg:text-[30px]">
            Quản lý Mini Game
          </h1>
          <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">
            Bật/tắt trò chơi, cấu hình lối chơi và các hạng phần thưởng theo xác suất. Hệ thống tự
            chọn trò chơi và phát voucher cho mỗi đơn hoàn tất.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void load(true)} disabled={refreshing}>
            <RefreshCw className={cn('size-4', refreshing && 'animate-spin')} />
            Làm mới
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setTestGameKey(null)
              setTestOpen(true)
            }}
          >
            <Play className="size-4" />
            Chơi thử nghiệm
          </Button>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Trò chơi đang bật</p>
            <p className="mt-1 text-2xl font-bold text-[#111827]">
              {loading ? '—' : `${totals.active}/${games.length}`}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Tổng lượt chơi</p>
            <p className="mt-1 text-2xl font-bold text-[#111827]">{loading ? '—' : totals.plays}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Lượt trúng thưởng</p>
            <p className="mt-1 text-2xl font-bold text-[#111827]">{loading ? '—' : totals.wins}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Voucher đã phát</p>
            <p className="mt-1 text-2xl font-bold text-[#111827]">{loading ? '—' : totals.vouchers}</p>
          </CardContent>
        </Card>
      </div>

      {loadError ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
            <AlertCircle className="size-8 text-destructive" />
            <p className="text-sm text-destructive">{loadError}</p>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              Thử lại
            </Button>
          </CardContent>
        </Card>
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {games.map((game) => {
            const Icon = GAME_ICONS[game.icon] ?? Gamepad2
            return (
              <Card key={game.key} className="flex flex-col overflow-hidden border-border/70">
                {/* 16:9 local illustration — distinct per mechanic, with fallback. */}
                <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-border/70 bg-[#0B0D12]">
                  <img
                    src={GAME_ILLUSTRATIONS[game.key] ?? FALLBACK_ILLUSTRATION}
                    alt={`Minh họa trò chơi ${game.name}`}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover"
                    onError={(event) => {
                      if (event.currentTarget.src.endsWith(FALLBACK_ILLUSTRATION)) return
                      event.currentTarget.src = FALLBACK_ILLUSTRATION
                    }}
                  />
                  <Badge
                    variant="outline"
                    className={cn(
                      'absolute top-2 right-2 gap-1 bg-white/95 shadow-sm backdrop-blur',
                      STATUS_CLASS[game.status]
                    )}
                  >
                    {game.status === 'active' ? (
                      <CheckCircle2 className="size-3" />
                    ) : game.status === 'disabled' ? (
                      <PauseCircle className="size-3" />
                    ) : (
                      <Lock className="size-3" />
                    )}
                    {STATUS_LABEL[game.status]}
                  </Badge>
                </div>

                <CardHeader className="gap-2 p-4 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <CardTitle className="text-base font-semibold">{game.name}</CardTitle>
                      <p className="font-mono text-[11px] text-muted-foreground">{game.key}</p>
                    </div>
                  </div>
                  <CardDescription className="line-clamp-2 text-xs">{game.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3 p-4 pt-0">
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="rounded-lg bg-muted/60 px-2 py-1.5">
                      <span className="text-muted-foreground">Lượt chơi</span>
                      <strong className="ml-1 text-foreground">{game.stats.plays}</strong>
                    </div>
                    <div className="rounded-lg bg-muted/60 px-2 py-1.5">
                      <span className="text-muted-foreground">Hoàn tất</span>
                      <strong className="ml-1 text-foreground">{game.stats.completed}</strong>
                    </div>
                    <div className="rounded-lg bg-muted/60 px-2 py-1.5">
                      <span className="text-muted-foreground">Trúng</span>
                      <strong className="ml-1 text-foreground">{game.stats.wins}</strong>
                    </div>
                    <div className="rounded-lg bg-muted/60 px-2 py-1.5">
                      <span className="text-muted-foreground">Không thưởng</span>
                      <strong className="ml-1 text-foreground">{game.stats.noReward}</strong>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-border/70 px-2 py-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <TrendingUp className="size-3" />
                      Voucher đã phát
                    </span>
                    <strong>{game.stats.vouchersIssued}</strong>
                  </div>

                  <div className="mt-auto grid grid-cols-3 gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1 px-1 text-[11px]"
                      onClick={() => openStatus(game)}
                    >
                      <Cog className="size-3.5 shrink-0" />
                      Trạng thái
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1 px-1 text-[11px]"
                      onClick={() => openEdit(game)}
                    >
                      <Cog className="size-3.5 shrink-0" />
                      Cấu hình
                    </Button>
                    <Button
                      size="sm"
                      className="gap-1 px-1 text-[11px]"
                      onClick={() => {
                        setTestGameKey(game.key)
                        setTestOpen(true)
                      }}
                    >
                      <Play className="size-3.5 shrink-0" />
                      Chơi thử
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* ---------------- Status dialog ---------------- */}
      <Dialog open={statusGame !== null} onOpenChange={(open) => !open && setStatusGame(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Trạng thái — {statusGame?.name}</DialogTitle>
            <DialogDescription>
              Chỉ trò chơi <strong>đang hoạt động</strong> mới được hệ thống chọn ngẫu nhiên. Tạm
              tắt hoặc khóa sẽ loại trò chơi khỏi danh sách.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <FieldLabel>Trạng thái</FieldLabel>
              <Select
                value={statusDraft.status}
                onValueChange={(value) =>
                  setStatusDraft((draft) => ({ ...draft, status: value as MiniGameStatus }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Đang hoạt động</SelectItem>
                  <SelectItem value="disabled">Tạm tắt</SelectItem>
                  <SelectItem value="locked">Đã khóa</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <FieldLabel>Ghi chú (tùy chọn)</FieldLabel>
              <Textarea
                value={statusDraft.note}
                maxLength={300}
                onChange={(event) =>
                  setStatusDraft((draft) => ({ ...draft, note: event.target.value }))
                }
                placeholder="Ví dụ: tạm tắt để bảo trì"
                className="min-h-20 text-sm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusGame(null)}>
              Hủy
            </Button>
            <Button onClick={() => void saveStatus()} disabled={statusSaving}>
              {statusSaving ? <Loader2 className="size-4 animate-spin" /> : null}
              Lưu trạng thái
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------------- Config + rewards dialog ---------------- */}
      <Dialog open={editGame !== null} onOpenChange={(open) => !open && setEditGame(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Cấu hình — {editGame?.name}</DialogTitle>
            <DialogDescription>
              Điều chỉnh lối chơi và các hạng phần thưởng. Kết quả trúng thưởng luôn do máy chủ
              quyết định.
            </DialogDescription>
          </DialogHeader>

          {formError ? (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{formError}</span>
            </div>
          ) : null}

          <Tabs defaultValue="gameplay">
            <TabsList className="w-full">
              <TabsTrigger value="gameplay">Lối chơi</TabsTrigger>
              <TabsTrigger value="rewards">Phần thưởng</TabsTrigger>
            </TabsList>

            <TabsContent value="gameplay" className="space-y-4 pt-3">
              {configDraft ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <FieldLabel>Thời lượng (giây)</FieldLabel>
                      <Input
                        type="number"
                        min={10}
                        max={300}
                        value={configDraft.durationSeconds}
                        onChange={(event) =>
                          setConfigDraft({ ...configDraft, durationSeconds: event.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <FieldLabel>Điểm mục tiêu</FieldLabel>
                      <Input
                        type="number"
                        min={1}
                        max={10_000}
                        value={configDraft.targetScore}
                        onChange={(event) =>
                          setConfigDraft({ ...configDraft, targetScore: event.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <FieldLabel>Điểm tối đa</FieldLabel>
                      <Input
                        type="number"
                        min={1}
                        max={10_000}
                        value={configDraft.maxScore}
                        onChange={(event) =>
                          setConfigDraft({ ...configDraft, maxScore: event.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <FieldLabel>Hướng dẫn (mỗi dòng một bước, tối đa 8 dòng)</FieldLabel>
                    <Textarea
                      value={configDraft.instructions}
                      onChange={(event) =>
                        setConfigDraft({ ...configDraft, instructions: event.target.value })
                      }
                      className="min-h-28 text-sm"
                    />
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setEditGame(null)}>
                      Hủy
                    </Button>
                    <Button onClick={() => void saveConfig()} disabled={savingConfig}>
                      {savingConfig ? <Loader2 className="size-4 animate-spin" /> : null}
                      Lưu cấu hình
                    </Button>
                  </DialogFooter>
                </>
              ) : null}
            </TabsContent>

            <TabsContent value="rewards" className="space-y-3 pt-3">
              <div
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs',
                  probabilityOk
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-amber-300 bg-amber-50 text-amber-700'
                )}
              >
                <span className="font-semibold">
                  Tổng xác suất hạng đang bật: {activeProbability.toFixed(2)}%
                </span>
                <span>{probabilityOk ? 'Hợp lệ (100%)' : 'Cần đúng 100% để lưu'}</span>
              </div>

              <div className="space-y-3">
                {tierDrafts.map((tier, index) => (
                  <div key={`${tier.key}-${index}`} className="rounded-lg border border-border/70 p-3">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Hạng #{index + 1}
                        {editGame?.tiers[index] ? (
                          <span className="ml-2 font-normal">
                            đã phát {editGame.tiers[index].issued}
                          </span>
                        ) : null}
                      </span>
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Switch
                            checked={tier.active}
                            onCheckedChange={(checked) => updateTier(index, { active: checked })}
                          />
                          Kích hoạt
                        </label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-[11px] text-destructive hover:text-destructive"
                          onClick={() => removeTier(index)}
                        >
                          <Trash2 className="size-3.5" />
                          Xóa
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-1">
                        <FieldLabel>Mã hạng</FieldLabel>
                        <Input
                          value={tier.key}
                          maxLength={40}
                          onChange={(event) => updateTier(index, { key: event.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <FieldLabel>Tên hạng</FieldLabel>
                        <Input
                          value={tier.label}
                          maxLength={80}
                          onChange={(event) => updateTier(index, { label: event.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <FieldLabel>Xác suất (%)</FieldLabel>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          step="0.01"
                          value={tier.probability}
                          onChange={(event) =>
                            updateTier(index, { probability: event.target.value })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <FieldLabel>Loại thưởng</FieldLabel>
                        <Select
                          value={tier.type}
                          onValueChange={(value) =>
                            updateTier(index, {
                              type: value as RewardTierType,
                              value: value === 'none' ? '0' : tier.value,
                            })
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="percent">Giảm %</SelectItem>
                            <SelectItem value="fixed">Giảm tiền</SelectItem>
                            <SelectItem value="none">Không thưởng</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <FieldLabel>
                          Giá trị {tier.type === 'percent' ? '(%)' : tier.type === 'fixed' ? '(₫)' : ''}
                        </FieldLabel>
                        <Input
                          type="number"
                          min={0}
                          value={tier.value}
                          disabled={tier.type === 'none'}
                          onChange={(event) => updateTier(index, { value: event.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <FieldLabel>Đơn tối thiểu (₫)</FieldLabel>
                        <Input
                          type="number"
                          min={0}
                          value={tier.minOrder}
                          onChange={(event) => updateTier(index, { minOrder: event.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <FieldLabel>Giảm tối đa (₫)</FieldLabel>
                        <Input
                          type="number"
                          min={0}
                          placeholder="Không giới hạn"
                          value={tier.maxDiscount}
                          onChange={(event) =>
                            updateTier(index, { maxDiscount: event.target.value })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <FieldLabel>Hiệu lực (ngày)</FieldLabel>
                        <Input
                          type="number"
                          min={1}
                          max={365}
                          value={tier.validDays}
                          onChange={(event) => updateTier(index, { validDays: event.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <FieldLabel>Số lượng</FieldLabel>
                        <Input
                          type="number"
                          min={0}
                          placeholder="Không giới hạn"
                          value={tier.stock}
                          onChange={(event) => updateTier(index, { stock: event.target.value })}
                        />
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] text-muted-foreground">
                      {tier.type === 'none'
                        ? 'Hạng này không phát voucher khi trúng.'
                        : tier.type === 'percent'
                          ? `Voucher giảm ${tier.value || 0}%${
                              tier.maxDiscount ? ` (tối đa ${formatCurrency(Number(tier.maxDiscount))})` : ''
                            }.`
                          : `Voucher giảm ${formatCurrency(Number(tier.value) || 0)}.`}
                    </p>
                  </div>
                ))}
              </div>

              <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={addTier}>
                <Plus className="size-4" />
                Thêm hạng
              </Button>

              <DialogFooter>
                <Button variant="outline" onClick={() => setEditGame(null)}>
                  Hủy
                </Button>
                <Button onClick={() => void saveTiers()} disabled={savingTiers || !probabilityOk}>
                  {savingTiers ? <Loader2 className="size-4 animate-spin" /> : null}
                  Lưu phần thưởng
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      <Suspense
        fallback={
          <div className="flex items-center justify-center py-8">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        }
      >
        <MiniGameModal
          open={testOpen}
          onOpenChange={setTestOpen}
          testGameKey={testGameKey ?? undefined}
        />
      </Suspense>
    </div>
  )
}
