import { useEffect, useState } from 'react'
import {
  Banknote,
  CalendarDays,
  ChevronRight,
  Copy,
  Lock,
  Percent,
  Plus,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  Ticket,
  TrendingUp,
  Trash2,
  Zap,
} from 'lucide-react'
import { couponApi } from '@/services'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { getApiErrorInfo } from '@/lib/apiError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { formatCurrency, formatDate } from '@/lib'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import type { Coupon, CouponType } from '@/types'

/**
 * PLAN 6 T6 — honest-omit ledger for `.stitch/designs/admin-coupons.html`
 * (plan decisions #3/#4/#5/#6/#7 · survey §1.7; server contract =
 * `validators/coupon.ts:4-11`, `models/Coupon.ts:3-18`, `routes/coupon.ts:17-22`,
 * `controllers/couponController.ts:8-32`).
 *
 * SERVER FILTER REALITY: `GET /api/coupons` (admin) is `couponController.list`
 * (couponController.ts:8-12) → `couponService.list()` takes NO params and the
 * route carries no query validator — the response is the COMPLETE coupon array
 * with no pagination envelope. Consequently every filter/count on this page is a
 * client-side derivation over the fully loaded dataset (decision #4: values come
 * from the loaded page; here the loaded page IS the whole collection), and no
 * request ever carries a filter param the server does not define (decision #5).
 *
 * FORM = `createCouponSchema` field-for-field (validators/coupon.ts:4-11), the
 * 6 real fields only:
 *   code (string 2–50, line 5) · discount (number 1–100000000, line 6) ·
 *   type ('percent'|'fixed' enum models/Coupon.ts:3-6, line 7) · expiredDate
 *   (date, line 8) · quantity (int ≥0, line 9) · minOrder (≥0, line 10 — the
 *   legacy form OMITTED it; AC5). Client validation mirrors those rules plus
 *   the preserved legacy percent-cap check (percent > 100 rejected client-side;
 *   the server max for both types is 1e8). `updateCouponSchema` = the same
 *   schema `.partial()` (validators/coupon.ts:13) → PUT sends the identical
 *   body shape (legacy payload byte-preserved).
 *
 * Screen slots with NO server backing — omitted here, none rendered:
 * - **Tabs "Đang kích hoạt / Hết hạn / Tạm dừng" as server filters** — the list
 *   endpoint filters NOTHING (ledger above) → the 3 kept tabs are client-derived
 *   from real fields (`expiredDate` vs now, `usedCount` vs `quantity`); the
 *   **"Tạm dừng" tab has NO suspend field** (Coupon model = 10 fields,
 *   models/Coupon.ts:8-17) → omitted.
 * - **Column "Nguồn phát hành" + filter "Nguồn: Hệ thống / Mini-game Đập hộp"**
 *   — no `Coupon.source` field; `source` exists only on `UserCoupon` and the
 *   checkout-side eligible projection (couponService.ts:108,125,185,213) →
 *   omitted.
 * - **Type option "Miễn phí vận chuyển"** — server enum is percent|fixed only
 *   (models/Coupon.ts:3-6) → omitted.
 * - **KPI "Doanh thu qua voucher 184.500.000₫", "Tỷ lệ chuyển đổi voucher
 *   38.5%", sub-lines "+2 mã mới tuần này / Đạt 72% hạn mức tháng / +14.2%"**
 *   — no coupon stats endpoint exists → omitted (zero-fabrication). The 2 kept
 *   cards are real loaded-dataset derivations (active rows / Σ usedCount).
 * - **Dialog field "Giảm tối đa" (maxDiscount, "Cho giảm %")** — not in
 *   `createCouponSchema` → omitted. **Toggle "Kích hoạt áp dụng"** — no
 *   `active` field; activity is derived from expiredDate/quantity → omitted.
 * - **Row "more_vert"/"visibility"** — no designed detail surface → omitted;
 *   row actions = real `edit` (PUT /coupons/:id) + `delete`
 *   (DELETE routes/coupon.ts:21-22) behind a confirm (decision #7).
 * - **Pagination** — the server returns the full array (no page/limit params)
 *   → pager omitted; the footer shows real loaded/total counts.
 * - **Row hint "(tối đa 200.000₫)"** — the ₫ cap belongs to game-issued coupons
 *   (MAX_DISCOUNT_VND in `server/src/config/rewards.ts`) → not a property of
 *   admin coupons → omitted.
 * - **Date helper "Tự động chuyển trạng thái 'Hết hạn' lúc 23:59 ngày này."** —
 *   the model has no status field and no cron; the server decides expiry by
 *   `expiredDate < now` (couponService.ts:105) → helper rephrased to the true
 *   semantics.
 * - **409 (duplicate code, couponService.ts:66/76)** — global toast ONLY
 *   (apiClient.ts:32-33), no inline conflict handling (decision #6).
 */

type CouponFilter = 'all' | 'active' | 'expired'
type TypeFilter = 'all' | CouponType

interface CouponForm {
  code: string
  discount: number
  type: CouponType
  expiredDate: string
  quantity: number
  minOrder: number
}

type CouponFormErrors = Partial<Record<keyof CouponForm, string>>

const EMPTY: CouponForm = {
  code: '',
  discount: 0,
  type: 'percent',
  expiredDate: '',
  quantity: 0,
  minOrder: 0,
}

/** Screen tab labels (admin-coupons.html tab row) — "Tạm dừng" omitted (no field, ledger). */
const TABS: { value: CouponFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Đang kích hoạt' },
  { value: 'expired', label: 'Hết hạn' },
]

function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="border-border">
          {['Mã Voucher', 'Loại', 'Giá trị chiết khấu', 'Đơn tối thiểu', 'Hạn sử dụng', 'Lượt dùng', 'Trạng thái', 'Thao tác'].map((h) => (
            <TableHead key={h} className="text-muted-foreground whitespace-nowrap">{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: rows }).map((_, i) => (
          <TableRow key={i} className="border-border">
            {Array.from({ length: 8 }).map((__, j) => (
              <TableCell key={j}><Skeleton className="h-4 w-24 bg-muted" /></TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export default function AdminCouponsPage() {
  useDocumentTitle('Mã giảm giá')
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Coupon | null>(null)
  const [form, setForm] = useState<CouponForm>(EMPTY)
  const [errors, setErrors] = useState<CouponFormErrors>({})
  const [saving, setSaving] = useState(false)
  /** Screen filters — client-side over the complete unpaginated list (ledger). */
  const [tab, setTab] = useState<CouponFilter>('all')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [search, setSearch] = useState('')
  /** Row targeted by the delete confirm (decision #7 minimal confirm). */
  const [deleteTarget, setDeleteTarget] = useState<Coupon | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const openDelete = (c: Coupon) => {
    setDeleteTarget(c)
    setDeleteError('')
    setDeleting(false)
  }

  const load = () => {
    couponApi.list().then(setCoupons).catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(load, [])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY)
    setErrors({})
    setDialogOpen(true)
  }

  const openEdit = (c: Coupon) => {
    setEditing(c)
    setForm({
      code: c.code,
      discount: c.discount,
      type: c.type,
      expiredDate: c.expiredDate.slice(0, 10),
      quantity: c.quantity,
      minOrder: c.minOrder,
    })
    setErrors({})
    setDialogOpen(true)
  }

  /**
   * Client validation mirrors `createCouponSchema` (validators/coupon.ts:4-11,
   * AC5 — including `minOrder`) plus the preserved legacy percent-cap rule.
   * On any failing field no request is sent (0 POST for invalid input).
   */
  const validate = (values: CouponForm): CouponFormErrors => {
    const next: CouponFormErrors = {}
    const code = values.code.trim()
    if (!code) next.code = 'Vui lòng nhập mã giảm giá'
    else if (code.length < 2) next.code = 'Mã giảm giá tối thiểu 2 ký tự'
    else if (code.length > 50) next.code = 'Mã giảm giá tối đa 50 ký tự'

    if (values.discount < 1) next.discount = 'Giá trị giảm tối thiểu 1'
    else if (values.type === 'percent' && values.discount > 100) {
      next.discount = 'Phần trăm giảm không thể vượt quá 100%'
    }

    if (!values.expiredDate) next.expiredDate = 'Vui lòng chọn ngày hết hạn'
    else if (Number.isNaN(new Date(values.expiredDate).getTime())) {
      next.expiredDate = 'Ngày hết hạn không hợp lệ'
    }

    if (!Number.isInteger(values.quantity) || values.quantity < 0) {
      next.quantity = 'Số lượng không được âm'
    }
    if (Number.isNaN(values.minOrder) || values.minOrder < 0) {
      next.minOrder = 'Đơn hàng tối thiểu không được âm'
    }
    return next
  }

  /**
   * Every dialog edit re-validates as soon as an error is showing, so an inline
   * message clears the moment its value becomes valid instead of surviving
   * until the next submit (errors are otherwise only recomputed on submit).
   */
  const updateForm = (next: CouponForm) => {
    setForm(next)
    if (Object.keys(errors).length > 0) setErrors(validate(next))
  }

  const handleSave = async () => {
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setSaving(true)
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        discount: form.discount,
        type: form.type,
        expiredDate: new Date(form.expiredDate).toISOString(),
        quantity: form.quantity,
        minOrder: form.minOrder,
      }
      if (editing) {
        await couponApi.update(editing._id, payload)
        toast.success('Cập nhật mã giảm giá thành công')
      } else {
        await couponApi.create(payload)
        toast.success('Tạo mã giảm giá thành công')
      }
      setDialogOpen(false)
      load()
    } catch (err) {
      const info = getApiErrorInfo(err)
      // 409 duplicate code → global toast ONLY (apiClient.ts:32-33, decision #6).
      if (info.status !== 409) setErrors({ code: info.message })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    setDeleting(true)
    setDeleteError('')
    try {
      await couponApi.remove(id)
      toast.success('Xóa mã giảm giá thành công')
      setDeleteTarget(null)
      load()
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.status === 409) {
        setDeleteTarget(null) // global toast already shown (decision #6)
        return
      }
      // 400/403/404 → inline honest inside the confirm (decision #6).
      setDeleteError(info.message)
    } finally {
      setDeleting(false)
    }
  }

  const isExpired = (c: Coupon) => new Date(c.expiredDate) < new Date()
  const isUsedUp = (c: Coupon) => c.quantity > 0 && c.usedCount >= c.quantity

  /** Tab counts = real derivations over the complete loaded list (ledger). */
  const activeCount = coupons.filter((c) => !isExpired(c) && !isUsedUp(c)).length
  const expiredCount = coupons.filter(isExpired).length
  const usedTotal = coupons.reduce((sum, c) => sum + (c.usedCount || 0), 0)

  const query = search.trim().toUpperCase()
  const visible = coupons.filter((c) => {
    if (tab === 'active' && (isExpired(c) || isUsedUp(c))) return false
    if (tab === 'expired' && !isExpired(c)) return false
    if (typeFilter !== 'all' && c.type !== typeFilter) return false
    if (query && !c.code.includes(query)) return false
    return true
  })

  const hasActiveFilters = tab !== 'all' || typeFilter !== 'all' || search.trim() !== ''
  const resetFilters = () => {
    setTab('all')
    setTypeFilter('all')
    setSearch('')
  }

  const statusOf = (c: Coupon): { label: string; className: string } => {
    if (isExpired(c)) return { label: 'Hết hạn', className: 'border-destructive/40 bg-destructive/10 text-destructive' }
    if (isUsedUp(c)) return { label: 'Hết lượt', className: 'border-border bg-muted text-muted-foreground' }
    return { label: 'Đang áp dụng', className: 'border-success/40 bg-success/10 text-success' }
  }

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      toast.success(`Đã sao chép ${code}`)
    } catch {
      toast.error('Không thể sao chép mã')
    }
  }

  const fieldProps = (key: keyof CouponForm) => ({
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `${key}-error` : undefined,
  })

  return (
    <div className="space-y-6">
      {/* Header: breadcrumb + H1 + real count badge + description (screen copy verbatim). */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <nav className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label="Đường dẫn trang">
            <span>STORE 3D</span>
            <ChevronRight className="size-3" />
            <span>Khuyến mãi</span>
            <ChevronRight className="size-3" />
            <span className="text-foreground">Quản lý mã giảm giá</span>
          </nav>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Mã giảm giá</h1>
            <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
              {coupons.length} mã
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản lý, phát hành và thống kê voucher khuyến mãi xưởng in 3D
          </p>
        </div>
        <Button onClick={openCreate} className="min-h-11 shrink-0">
          <Plus className="size-4" />
          Tạo mã mới
        </Button>
      </div>

      {/* KPI: 2 honest cards (real loaded-dataset values); revenue/conversion cards omitted (ledger). */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card/50 p-4 transition-colors hover:border-primary/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Tổng mã đang chạy</span>
            <span className="flex size-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
              <Zap className="size-4" />
            </span>
          </div>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-primary">{activeCount}</span>
            <span className="text-xs text-muted-foreground">mã</span>
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card/50 p-4 transition-colors hover:border-success/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Tổng lượt đã dùng</span>
            <span className="flex size-8 items-center justify-center rounded-lg border border-success/30 bg-success/10 text-success">
              <TrendingUp className="size-4" />
            </span>
          </div>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-success">{usedTotal}</span>
            <span className="text-xs text-muted-foreground">lượt</span>
          </p>
        </div>
      </section>

      {/* ==================== MAIN PANEL: tabs + filter bar + table ==================== */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card/50">
        {/* Tab-switcher row (screen labels; counts = real loaded-dataset derivations, ledger). */}
        <div className="border-b border-border px-4 pt-3 sm:px-6">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-3" role="group" aria-label="Lọc theo trạng thái">
            {TABS.map((t) => {
              const active = tab === t.value
              const count = t.value === 'all' ? coupons.length : t.value === 'active' ? activeCount : expiredCount
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTab(t.value)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-t-lg border-t-2 px-3 text-xs font-semibold transition-colors',
                    active
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  )}
                >
                  {t.label}
                  <span className={cn(
                    'rounded-full px-1.5 py-0.5 font-mono text-[10px]',
                    active ? 'bg-background text-primary' : 'bg-muted text-muted-foreground',
                  )}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Filter bar: search = client-side code match (no server param — ledger); type select = real
            `type` field; source select omitted (no field). Refresh reloads the same list endpoint. */}
        <div className="flex flex-col gap-2 border-b border-border bg-muted/30 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:min-w-[240px]">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã code…"
              aria-label="Tìm mã code (lọc nhanh trong danh sách đã tải)"
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as TypeFilter)}>
              <SelectTrigger size="sm" className="min-h-11 w-full sm:w-[230px]" aria-label="Loại giảm giá">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Loại giảm giá: Tất cả</SelectItem>
                <SelectItem value="percent">Giảm theo %</SelectItem>
                <SelectItem value="fixed">Giảm tiền mặt cố định</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              aria-label="Đặt lại bộ lọc"
              title="Đặt lại bộ lọc"
              className="size-11 text-muted-foreground"
            >
              <RotateCcw className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => { setLoading(true); load() }}
              aria-label="Tải lại danh sách"
              title="Tải lại danh sách"
              className="size-11 text-muted-foreground"
            >
              <RefreshCw className="size-4" />
            </Button>
          </div>
        </div>

        {loading ? (
          <TableSkeleton />
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-muted">
              <SearchX className="size-7 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">
                {coupons.length === 0 ? 'Chưa có mã giảm giá nào' : 'Không tìm thấy mã giảm giá'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {coupons.length === 0
                  ? 'Bấm “Tạo mã mới” để phát hành voucher đầu tiên.'
                  : 'Thử thay đổi từ khóa hoặc bộ lọc của bạn.'}
              </p>
            </div>
            {coupons.length > 0 && hasActiveFilters && (
              <Button variant="outline" size="sm" onClick={resetFilters} className="mt-1 min-h-11">
                Xóa bộ lọc
              </Button>
            )}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border">
                {['Mã Voucher', 'Loại', 'Giá trị chiết khấu', 'Đơn tối thiểu', 'Hạn sử dụng', 'Lượt dùng', 'Trạng thái'].map((h) => (
                  <TableHead key={h} className="text-muted-foreground h-12 whitespace-nowrap">
                    {h}
                  </TableHead>
                ))}
                {/* Omitted column: "Nguồn phát hành" — no Coupon.source field (ledger). */}
                <TableHead className="text-muted-foreground h-12 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((c) => {
                const status = statusOf(c)
                return (
                  <TableRow key={c._id} className="border-border hover:bg-muted/40">
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold tracking-wide text-primary">{c.code}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => copyCode(c.code)}
                          aria-label={`Sao chép mã ${c.code}`}
                          title="Sao chép mã"
                          className="size-8 text-muted-foreground hover:text-primary"
                        >
                          <Copy className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
                        {c.type === 'percent' ? <Percent className="size-3.5 text-primary" /> : <Banknote className="size-3.5 text-primary" />}
                        {c.type === 'percent' ? 'Giảm %' : 'Giảm tiền mặt'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-sm font-bold text-foreground">
                        {c.type === 'percent' ? `${c.discount}%` : formatCurrency(c.discount)}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs whitespace-nowrap text-muted-foreground">
                      {formatCurrency(c.minOrder)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDate(c.expiredDate)}
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs whitespace-nowrap">
                        {c.usedCount}/{c.quantity || '∞'}
                      </span>
                      {c.quantity > 0 && (
                        <div className="text-[10px] text-muted-foreground">
                          {Math.round((c.usedCount / c.quantity) * 100)}%
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn('font-semibold', status.className)}>
                        {status.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(c)}
                          aria-label={`Sửa mã ${c.code}`}
                          title="Chỉnh sửa mã giảm giá"
                          className="size-11 text-muted-foreground hover:text-primary"
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openDelete(c)}
                          aria-label={`Xóa mã ${c.code}`}
                          title="Xóa mã giảm giá"
                          className="size-11 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                        {/* Omitted: "more_vert"/"visibility" row actions — no designed detail surface (ledger). */}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}

        {/* Footer counts = real loaded/total values (server has no pager — ledger). */}
        {!loading && coupons.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 sm:flex-row sm:px-6">
            <p className="text-xs text-muted-foreground">
              {hasActiveFilters ? (
                <>
                  Hiển thị <span className="font-mono font-bold text-foreground">{visible.length}</span> trong tổng số{' '}
                  <span className="font-mono font-bold text-primary">{coupons.length}</span> mã khuyến mãi
                </>
              ) : (
                <>
                  Hiển thị <span className="font-mono font-bold text-foreground">1 - {coupons.length}</span> trên tổng số{' '}
                  <span className="font-mono font-bold text-primary">{coupons.length}</span> mã khuyến mãi
                </>
              )}
            </p>
          </div>
        )}
      </div>

      {/* ============ CREATE / EDIT DIALOG (screen modal; fields = validator EXACTLY, ledger) ========== */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-start gap-3 text-left">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                <Ticket className="size-5" />
              </span>
              <div>
                <DialogTitle className="leading-snug">
                  {editing ? 'Chỉnh sửa mã giảm giá' : 'Tạo mã mới'}
                </DialogTitle>
                <p className="text-xs text-muted-foreground">
                  Cập nhật thông số áp dụng cho chiến dịch voucher
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="grid gap-4">
            {/* Field 1: code (create: editable; edit: locked per screen "Khóa không đổi"). */}
            <div className="grid gap-2">
              <Label htmlFor="coupon-code" className="flex items-center justify-between">
                <span>Mã Voucher (Code)</span>
                {editing && (
                  <span className="flex items-center gap-1 text-[10px] font-normal text-muted-foreground">
                    <Lock className="size-3" /> Khóa không đổi
                  </span>
                )}
              </Label>
              <Input
                id="coupon-code"
                value={form.code}
                onChange={(e) => updateForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="SALE10"
                readOnly={Boolean(editing)}
                className={cn('font-mono', editing && 'cursor-not-allowed opacity-70')}
                {...fieldProps('code')}
              />
              <p className="text-[10px] text-muted-foreground">
                Mã định danh duy nhất được áp dụng lúc thanh toán đơn hàng.
              </p>
              {errors.code && (
                <p id="coupon-code-error" className="text-xs font-medium text-destructive">{errors.code}</p>
              )}
            </div>

            {/* Field 2: type — server enum percent|fixed (models/Coupon.ts:3-6), screen segmented control. */}
            <div className="grid gap-2">
              <Label>Loại chiết khấu</Label>
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/40 p-1">
                {([
                  { value: 'percent', label: 'Giảm theo %', icon: Percent },
                  { value: 'fixed', label: 'Giảm tiền mặt', icon: Banknote },
                ] as const).map((opt) => {
                  const active = form.type === opt.value
                  const Icon = opt.icon
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateForm({ ...form, type: opt.value })}
                      aria-pressed={active}
                      className={cn(
                        'inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors',
                        active
                          ? 'bg-primary/15 text-primary shadow-sm'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Icon className="size-4" />
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Fields 3+4: discount (+ %/₫ unit) & minOrder. "Giảm tối đa" omitted (ledger). */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="coupon-discount">Giá trị giảm</Label>
                <div className="relative">
                  <Input
                    id="coupon-discount"
                    type="number"
                    min={1}
                    value={form.discount || ''}
                    onChange={(e) => updateForm({ ...form, discount: Number(e.target.value) })}
                    className="pr-8 font-mono font-bold"
                    {...fieldProps('discount')}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-bold text-primary">
                    {form.type === 'percent' ? '%' : '₫'}
                  </span>
                </div>
                {errors.discount && (
                  <p id="coupon-discount-error" className="text-xs font-medium text-destructive">{errors.discount}</p>
                )}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="coupon-minorder">Đơn hàng tối thiểu</Label>
                <div className="relative">
                  <Input
                    id="coupon-minorder"
                    type="number"
                    min={0}
                    value={form.minOrder || ''}
                    onChange={(e) => updateForm({ ...form, minOrder: Number(e.target.value) })}
                    className="pr-8 font-mono"
                    {...fieldProps('minOrder')}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">₫</span>
                </div>
                {errors.minOrder && (
                  <p id="coupon-minorder-error" className="text-xs font-medium text-destructive">{errors.minOrder}</p>
                )}
              </div>
            </div>

            {/* Field 5: quantity (+ real usedCount line). */}
            <div className="grid gap-2">
              <Label htmlFor="coupon-quantity" className="flex items-center justify-between">
                <span>Số lượng phát hành</span>
                {editing && (
                  <span className="font-mono text-[10px] font-normal text-success">
                    Đã dùng {editing.usedCount} lượt
                  </span>
                )}
              </Label>
              <div className="relative">
                <Input
                  id="coupon-quantity"
                  type="number"
                  min={0}
                  value={form.quantity}
                  onChange={(e) => updateForm({ ...form, quantity: Number(e.target.value) })}
                  className="pr-12 font-mono"
                  {...fieldProps('quantity')}
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted-foreground">
                  lượt
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground">Nhập 0 để không giới hạn số lượt dùng.</p>
              {errors.quantity && (
                <p id="coupon-quantity-error" className="text-xs font-medium text-destructive">{errors.quantity}</p>
              )}
            </div>

            {/* Field 6: expiredDate. Screen helper rephrased to true server semantics (ledger). */}
            <div className="grid gap-2">
              <Label htmlFor="coupon-expiry">Ngày hết hạn áp dụng</Label>
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="coupon-expiry"
                  type="date"
                  value={form.expiredDate}
                  onChange={(e) => updateForm({ ...form, expiredDate: e.target.value })}
                  className="pl-9 font-mono"
                  {...fieldProps('expiredDate')}
                />
              </div>
              <p className="text-[10px] text-muted-foreground">
                Mã tự động được xem là hết hạn sau thời điểm đã chọn.
              </p>
              {errors.expiredDate && (
                <p id="coupon-expiry-error" className="text-xs font-medium text-destructive">{errors.expiredDate}</p>
              )}
            </div>

            {/* Omitted: "Giảm tối đa" maxDiscount field + "Kích hoạt áp dụng" toggle — no server fields (ledger). */}
          </div>

          <DialogFooter className="border-t border-border/60 pt-3">
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="min-h-11">
              Hủy bỏ
            </Button>
            <Button onClick={handleSave} disabled={saving} className="min-h-11">
              {saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Tạo mã mới'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ DELETE CONFIRM — decision #7 minimal confirm (overlays-spec TILE 02 header/
          description/footer shape, overlays-spec.html:44-70; role/focus trap/Escape = shadcn
          AlertDialog → role="alertdialog"). DELETE /api/coupons/:id = real endpoint (routes/coupon.ts:22). */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null)
            setDeleteError('')
          }
        }}
      >
        <AlertDialogContent className="border-destructive/40 sm:max-w-md">
          <AlertDialogHeader className="flex-row items-start gap-3.5 text-left">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
              <Trash2 className="size-5" />
            </span>
            <div className="flex-1 space-y-1.5">
              <AlertDialogTitle className="leading-snug">
                Xóa mã giảm giá <span className="font-mono font-black text-primary">{deleteTarget?.code ?? ''}</span>?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs leading-relaxed">
                Bạn có chắc muốn xóa mã “{deleteTarget?.code ?? ''}”? Mã sẽ không thể áp dụng tại trang thanh toán sau khi xóa.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          {deleteError && (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] font-medium text-destructive">
              {deleteError}
            </p>
          )}
          <AlertDialogFooter className="mt-2 border-t border-border/60 pt-3">
            <AlertDialogCancel disabled={deleting} className="min-h-11">Hủy bỏ</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
              onClick={(e) => {
                // Keep the dialog open for inline errors; it closes on success only.
                e.preventDefault()
                if (deleting) return
                if (deleteTarget) void handleDelete(deleteTarget._id)
              }}
            >
              <Trash2 className="size-4" />
              {deleting ? 'Đang xóa...' : 'Xóa mã'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
