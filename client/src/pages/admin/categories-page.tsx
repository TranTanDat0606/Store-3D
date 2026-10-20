import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Inbox, Layers, Package, Pencil, Plus, RefreshCw, Search, SearchX, Trash2 } from 'lucide-react'
import { categoryApi } from '@/services'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { getErrorMessage } from '@/services/apiClient'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { ImageUpload } from '@/components/admin/image-upload'
import { resolveImageUrl } from '@/lib'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import type { Category } from '@/types'

/**
 * PLAN 6 T3 — honest-omit ledger for `.stitch/designs/admin-categories.html`
 * (plan decisions #3/#4/#5/#7 · survey §1.4; server contract = `create/updateCategorySchema`
 * server/src/validators/category.ts:3-10 + `categoryService` server/src/services/categoryService.ts).
 *
 * Every screen slot without a real data source is omitted here, none rendered:
 * - **Header chip "7 Hoạt động" + table "Trạng thái" column ("Hiển thị"/"Tạm ẩn") +
 *   status filter dropdown** — Category has NO visibility/status field
 *   (models/Category.ts:4-11: name/slug/image/description only) → omitted.
 * - **"Menu chính" toggle column + dialog toggles "Hiển thị trên menu chính" /
 *   "Kích hoạt hiển thị ngay sau khi tạo"** — no menu-visibility/active field → omitted.
 * - **KPI card 2 "Sản phẩm đã phân loại 128 mẫu 3D"** — Σ productCount across
 *   categories = cross-row aggregation beyond decision #4 → omitted; per-category
 *   counts (REAL server field, see below) render in the table instead.
 * - **KPI card 3 "Danh mục hot nhất … 48 mẫu · 37.5% doanh số in"** — no
 *   per-category sales-attribution endpoint → omitted. Legacy cards
 *   "Có sản phẩm"/"Trống" kept: counts over the FULLY-LOADED `/categories/all`
 *   list (decision #4 loaded-list values; `productCount` = server field).
 * - **"Xuất Excel (.xlsx)"** — no category export endpoint (`GET /admin/stats/export-excel`
 *   = the ORDERS workbook, routes/stats.ts:14) → omitted.
 * - **Checkbox/bulk select ("Đã chọn 0 danh mục"), "Thứ tự" drag column +
 *   "Thứ tự hiển thị (Mặc định)" sort option** — no ordering field → omitted.
 * - **Dialog inputs "Đường dẫn tĩnh (Slug)", "Danh mục cha", "Thứ tự hiển thị"** —
 *   slug is OPTIONAL and auto-generated server-side (`ensureUniqueSlug`,
 *   categoryService.ts:7-18; legacy form never sent it → payload preserved
 *   byte-equivalent); parent/order have NO server fields → omitted.
 * - **Pagination "Trước/Sau" pager** — `GET /categories/all` is UNPAGINATED
 *   (no pagination envelope, categoryService.all:27-34) → count line only.
 *
 * Server behavior cited:
 * - **Search/sort params: NONE on `GET /categories/all`** (fixed `$sort: {name: 1}`,
 *   categoryService.ts:28) → search = CLIENT-side filter over the fully-loaded
 *   list (legacy behavior preserved; complete dataset, not a page slice — decision #5),
 *   sort select = client presentation ordering over the same list.
 * - **`productCount` IS a real server field**: `/categories/all` aggregates
 *   `$lookup products` + `$addFields: {productCount: {$size}}` (categoryService.ts:28-33).
 * - **Delete**: server REFUSES with 400 "Không thể xóa danh mục đang có sản phẩm"
 *   while the category has products (categoryService.remove:71-75) → the confirm
 *   dialog states the rule; the response surfaces as-is (legacy toast handler,
 *   decision #6: no 409 path on this route → nothing double-handled; apiClient
 *   owns the global 409 toast).
 * - **Create dialog = `createCategorySchema` EXACTLY** (name 2–100, slug optional
 *   auto, image REQUIRED, description ≤1000) via the legacy `ImageUpload`
 *   mechanism (multipart `POST /api/upload`, field `image`, 5MB → Cloudinary URL —
 *   server upload contract matches the screen's "tối đa 5MB" helper copy).
 */

const SCOPE_OPTIONS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'has', label: 'Có sản phẩm' },
  { value: 'empty', label: 'Trống' },
] as const

type Scope = (typeof SCOPE_OPTIONS)[number]['value']

/** Client-side presentation orderings over the fully-loaded list (server has no sort param — see ledger). */
const SORT_OPTIONS = [
  { value: 'name', label: 'Tên A-Z (Mặc định)' },
  { value: 'count', label: 'Số sản phẩm giảm dần' },
] as const

type SortMode = (typeof SORT_OPTIONS)[number]['value']

function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="border-border">
          {['Ảnh', 'Tên danh mục & Mô tả', 'Đường dẫn tĩnh (Slug)', 'Sản phẩm', 'Thao tác'].map((h) => (
            <TableHead key={h} className="text-muted-foreground">{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: rows }).map((_, i) => (
          <TableRow key={i} className="border-border">
            <TableCell><Skeleton className="size-10 rounded-lg bg-muted" /></TableCell>
            <TableCell>
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-36 bg-muted" />
                <Skeleton className="h-3 w-44 bg-muted" />
              </div>
            </TableCell>
            <TableCell><Skeleton className="h-4 w-28 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-4 w-14 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-8 w-20 bg-muted" /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export default function AdminCategoriesPage() {
  useDocumentTitle('Quản lý danh mục')
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [scope, setScope] = useState<Scope>('all')
  const [sortMode, setSortMode] = useState<SortMode>('name')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [form, setForm] = useState({ name: '', description: '', image: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = () => {
    setLoading(true)
    categoryApi.all().then(setCategories).catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(load, [])

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(timer)
  }, [search])

  const hasActiveFilters = Boolean(debouncedSearch.trim() || scope !== 'all')

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    const rows = categories.filter((cat) => {
      if (scope === 'has' && !(cat.productCount ?? 0)) return false
      if (scope === 'empty' && (cat.productCount ?? 0) > 0) return false
      if (q && !cat.name.toLowerCase().includes(q) && !cat.slug.toLowerCase().includes(q)) return false
      return true
    })
    // Client presentation ordering over the fully-loaded list (server `/categories/all` has a fixed name sort — ledger).
    if (sortMode === 'count') {
      return [...rows].sort((a, b) => (b.productCount ?? 0) - (a.productCount ?? 0) || a.name.localeCompare(b.name, 'vi'))
    }
    return rows
  }, [categories, debouncedSearch, scope, sortMode])

  const stats = useMemo(
    () => ({
      total: categories.length,
      hasProducts: categories.filter((c) => (c.productCount ?? 0) > 0).length,
      empty: categories.filter((c) => (c.productCount ?? 0) === 0).length,
    }),
    [categories],
  )

  const resetFilters = () => {
    setSearch('')
    setDebouncedSearch('')
    setScope('all')
  }

  const openCreate = () => {
    setEditing(null)
    setForm({ name: '', description: '', image: '' })
    setError('')
    setDialogOpen(true)
  }

  const openEdit = (cat: Category) => {
    setEditing(cat)
    setForm({ name: cat.name, description: cat.description ?? '', image: cat.image })
    setError('')
    setDialogOpen(true)
  }

  const handleSave = async () => {
    setError('')
    // Client pre-checks mirror `createCategorySchema` (server/src/validators/category.ts:3-8) — same messages; the server stays authoritative (400 → inline below).
    if (!form.name.trim()) {
      setError('Vui lòng nhập tên danh mục')
      return
    }
    if (form.name.trim().length < 2) {
      setError('Tên danh mục tối thiểu 2 ký tự')
      return
    }
    if (form.name.trim().length > 100) {
      setError('Tên danh mục tối đa 100 ký tự')
      return
    }
    if (form.description.length > 1000) {
      setError('Mô tả tối đa 1000 ký tự')
      return
    }
    if (!editing && !form.image) {
      setError('Hình ảnh danh mục là bắt buộc')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await categoryApi.update(editing._id, form)
        toast.success('Cập nhật danh mục thành công')
      } else {
        await categoryApi.create(form)
        toast.success('Tạo danh mục thành công')
      }
      setDialogOpen(false)
      load()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string, name: string) => {
    try {
      await categoryApi.remove(id)
      toast.success(`Đã xóa danh mục "${name}"`)
      load()
    } catch (err) {
      // Server rule surfaces as-is: 400 "Không thể xóa danh mục đang có sản phẩm" (categoryService.remove:71-75).
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-6">
      {/* Header: breadcrumb (screen copy) + H1 + real count badge + description (screen copy verbatim — no mock numbers). */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <nav className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label="Đường dẫn trang">
            <span>STORE 3D</span>
            <ChevronRight className="size-3" />
            <span>Kho hàng hóa</span>
            <ChevronRight className="size-3" />
            <span className="text-foreground">Danh mục sản phẩm</span>
          </nav>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Quản lý danh mục</h1>
            <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              {loading ? '…' : stats.total} danh mục
            </span>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Phân loại và điều hướng danh mục sản phẩm mô hình in 3D công nghệ Resin 8K Ultra &amp; FDM. Cập nhật thứ tự hiển thị thanh điều hướng catalog toàn hệ thống.
          </p>
        </div>
        <Button onClick={openCreate} className="min-h-11 shrink-0">
          <Plus className="size-4" />
          Thêm danh mục
        </Button>
        {/* Omitted: "Xuất Excel (.xlsx)" — no category export endpoint (see ledger). */}
      </div>

      {/* ==================== SUMMARY CARDS (screen: 3 bento cards → honest values, see ledger) ==================== */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {loading ? (
          <>
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-[104px] rounded-2xl bg-muted" />
            ))}
          </>
        ) : (
          <>
            {/* Real value: length of the fully-loaded `/categories/all` list (decision #4). */}
            <Card className="border-border bg-card/50 py-0 transition-colors hover:border-primary/40">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="min-w-0">
                  <span className="text-xs font-medium text-muted-foreground">Tổng số danh mục</span>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                    {stats.total} <span className="text-sm font-normal text-muted-foreground">phân loại chính</span>
                  </p>
                  {/* Omitted: "85.9% đang công khai ngoài website" — no visibility field (ledger). */}
                </div>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                  <Layers className="size-5" />
                </span>
              </CardContent>
            </Card>
            {/* Real value: count of rows with server field `productCount` > 0 (categoryService.all $lookup/$addFields). */}
            <Card className="border-border bg-card/50 py-0 transition-colors hover:border-primary/40">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="min-w-0">
                  <span className="text-xs font-medium text-muted-foreground">Có sản phẩm</span>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                    {stats.hasProducts} <span className="text-sm font-normal text-muted-foreground">danh mục</span>
                  </p>
                </div>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-success/30 bg-success/10 text-success">
                  <Package className="size-5" />
                </span>
              </CardContent>
            </Card>
            <Card className="border-border bg-card/50 py-0 transition-colors hover:border-primary/40">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="min-w-0">
                  <span className="text-xs font-medium text-muted-foreground">Trống</span>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                    {stats.empty} <span className="text-sm font-normal text-muted-foreground">danh mục</span>
                  </p>
                  {/* Omitted cards: "Sản phẩm đã phân loại" (cross-row Σ) + "Danh mục hot nhất" (no sales attribution) — ledger. */}
                </div>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
                  <Inbox className="size-5" />
                </span>
              </CardContent>
            </Card>
          </>
        )}
      </section>

      {/* Toolbar: search (client filter over fully-loaded list) + scope (legacy, server productCount) + sort (client presentation) + refresh. */}
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card/50 p-3 md:flex-row md:items-center">
        <div className="relative flex-1 md:max-w-80">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm danh mục theo tên, slug..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={scope} onValueChange={(v) => setScope(v as Scope)}>
              <SelectTrigger size="sm" className="min-h-11">
                <SelectValue placeholder="Trạng thái sản phẩm" />
              </SelectTrigger>
              <SelectContent>
                {SCOPE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sortMode} onValueChange={(v) => setSortMode(v as SortMode)}>
              <SelectTrigger size="sm" className="min-h-11">
                <SelectValue placeholder="Sắp xếp" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className="min-h-11 text-muted-foreground"
            >
              Đặt lại
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={load}
            className="min-h-11 min-w-11"
            aria-label="Làm mới danh mục"
            title="Làm mới"
          >
            <RefreshCw className="size-4" />
          </Button>
        </div>
      </div>

      {/* ==================== TABLE (screen columns minus no-field slots — ledger) ==================== */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card/50">
        {loading ? (
          <TableSkeleton />
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-muted">
              <SearchX className="size-7 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">
                {categories.length === 0 ? 'Chưa có danh mục' : 'Không tìm thấy danh mục'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {categories.length === 0
                  ? 'Tạo danh mục đầu tiên của bạn.'
                  : 'Thử thay đổi từ khóa hoặc bộ lọc của bạn.'}
              </p>
            </div>
            {categories.length === 0 ? (
              <Button size="sm" onClick={openCreate} className="mt-1 min-h-11">
                <Plus className="size-4" />
                Thêm danh mục
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={resetFilters} className="mt-1 min-h-11">
                Xóa bộ lọc
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead className="w-16 text-muted-foreground">Ảnh</TableHead>
                  <TableHead className="min-w-[220px] text-muted-foreground">Tên danh mục &amp; Mô tả</TableHead>
                  <TableHead className="text-muted-foreground">Đường dẫn tĩnh (Slug)</TableHead>
                  <TableHead className="text-center text-muted-foreground">Sản phẩm</TableHead>
                  <TableHead className="text-right text-muted-foreground">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((cat) => {
                  const productCount = cat.productCount ?? 0
                  return (
                    <TableRow key={cat._id} className="group border-border transition-colors duration-150 hover:bg-muted/40">
                      <TableCell>
                        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                          {cat.image ? (
                            <img src={resolveImageUrl(cat.image)} alt={cat.name} loading="lazy" className="size-full object-cover" />
                          ) : (
                            <Layers className="size-4 text-muted-foreground" />
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[220px]">
                        <p className="line-clamp-1 text-sm font-semibold text-foreground">{cat.name}</p>
                        <p className={cn('mt-0.5 line-clamp-1 text-xs', cat.description ? 'text-muted-foreground' : 'italic text-muted-foreground/70')}>
                          {cat.description || 'Chưa có mô tả'}
                        </p>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex rounded border border-border bg-muted px-2 py-0.5 font-mono text-xs text-primary">
                          /{cat.slug}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        {/* REAL server field: `productCount` via `/categories/all` $lookup/$addFields (categoryService.ts:28-33). */}
                        <span className={cn('font-mono text-sm font-semibold', productCount > 0 ? 'text-primary' : 'text-muted-foreground')}>
                          {productCount} mẫu
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(cat)}
                            aria-label="Chỉnh sửa danh mục"
                            title="Chỉnh sửa danh mục"
                            className="size-11 text-muted-foreground hover:bg-muted hover:text-primary"
                          >
                            <Pencil className="size-4" />
                          </Button>
                          {/* Destructive confirm per overlays-spec AlertDialog pattern (Hủy đơn AlertDialog half, overlays-spec.html:272-339; Plan 2 T10 base) — D#7 minimal confirm. */}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" aria-label="Xóa danh mục" title="Xóa danh mục" className="size-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                                <Trash2 className="size-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Xóa danh mục?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Bạn có chắc muốn xóa danh mục &quot;{cat.name}&quot;? Hành động không thể hoàn tác.
                                  Danh mục đang có sản phẩm sẽ không được phép xóa.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Hủy</AlertDialogCancel>
                                <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => handleDelete(cat._id, cat.name)}>
                                  Xóa
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Count line only — `/categories/all` is unpaginated, so the screen's Trước/Sau pager has no envelope to drive (ledger). */}
        {!loading && filtered.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:px-6">
            <span>
              Hiển thị <strong className="text-foreground">{filtered.length}</strong> trong số <strong className="text-foreground">{categories.length}</strong> danh mục
            </span>
          </div>
        )}
      </div>

      {/* ==================== CREATE/EDIT DIALOG (fields = `createCategorySchema` EXACTLY — ledger) ==================== */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Sửa danh mục' : 'Thêm danh mục mới'}</DialogTitle>
            {!editing && (
              <DialogDescription>Tạo mới phân loại hiển thị trên website và catalog STORE 3D</DialogDescription>
            )}
          </DialogHeader>
          {error && (
            <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="category-name">
                Tên danh mục <span className="text-primary">*</span>
              </Label>
              <Input
                id="category-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="vd: Tượng Chiến Binh Cyberpunk"
                maxLength={100}
                required
              />
              {/* Omitted: slug input — server auto-generates (`ensureUniqueSlug`); legacy payload preserved (ledger). */}
            </div>
            <div className="grid gap-2">
              <Label>
                Ảnh đại diện danh mục <span className="text-primary">*</span>
              </Label>
              {/* Legacy upload mechanism preserved: multipart `POST /api/upload` field `image`, 5MB → Cloudinary URL (validator wants a URL string). */}
              <ImageUpload
                images={form.image ? [form.image] : []}
                max={1}
                onChange={(images) => setForm({ ...form, image: images[0] ?? '' })}
              />
              <p className="text-[11px] text-muted-foreground">Hỗ trợ PNG, JPG hoặc WebP tối đa 5MB (Tỉ lệ chuẩn 1:1)</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="category-description">Mô tả danh mục</Label>
              <Textarea
                id="category-description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
                maxLength={1000}
                placeholder="Mô tả ngắn gọn đặc tính sản phẩm thuộc danh mục, vật liệu in Resin 8K Ultra hoặc sợi nhựa FDM khuyến nghị..."
              />
            </div>
            {/* Omitted: "Danh mục cha" / "Thứ tự hiển thị" inputs + menu-visibility/activate toggles — NO server fields (ledger). */}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="min-h-11">
              Hủy bỏ
            </Button>
            <Button onClick={handleSave} disabled={saving} className="min-h-11">
              {saving ? 'Đang lưu...' : 'Lưu danh mục'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
