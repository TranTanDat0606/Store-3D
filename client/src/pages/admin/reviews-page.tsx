import { useEffect, useState } from 'react'
import {
  ChevronRight,
  ImageOff,
  Search,
  SearchX,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react'
import { reviewApi } from '@/services'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { getApiErrorInfo } from '@/lib/apiError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
import { Pagination } from '@/components/common/pagination'
import { formatDateTime, resolveImageUrl } from '@/lib'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import type { PaginationMeta, Review } from '@/types'

/**
 * PLAN 6 T6 — honest-omit ledger for `.stitch/designs/admin-reviews.html`
 * (plan decisions #3/#4/#5/#6/#7 · survey §1.8; server contract =
 * `routes/review.ts:12-14`, `reviewService.listAll` services/reviewService.ts:101-117,
 * `reviewService.adminRemove` services/reviewService.ts:119-125, `Review` model
 * models/Review.ts:4-13).
 *
 * SERVER SURFACE: `GET /api/reviews/admin` (page/limit + `search` grepping the
 * `comment` field ONLY — reviewService.ts:105-109) and
 * `DELETE /api/reviews/admin/:id`. Nothing else exists, therefore:
 *
 * Screen slots with NO endpoint — omitted here, none rendered:
 * - **Moderation actions "reply" (Phản hồi ngay) and "pin"** — no reply/pin
 *   endpoints (routes/review.ts has no PUT /admin) → omitted; the row's only
 *   action is the real permanent DELETE behind a confirm (decision #7).
 * - **Review STATUS / moderation badges ("đã duyệt", needs-reply, "Cần phản hồi
 *   5")** — the `Review` model has NO status/reply field (models/Review.ts:4-13)
 *   → no status filter, no status chip, no moderation toggle anywhere.
 * - **Filters: star dropdown "Tất cả số sao (★ 1-5)", product dropdown, "Có ảnh
 *   / video thực tế" checkbox** — `listAll` accepts only page/limit/search →
 *   omitted (no rating/product/hasImage query params).
 * - **KPI "Điểm trung bình 4.7 / (84% 5★)", "Có ảnh / video 42 / 33%", star
 *   spectrum counts, "+14 tuần này"** — no aggregate endpoint; a per-page
 *   average/count would misrepresent the dataset (decision #4) → omitted.
 *   The kept card = real `pagination.total`.
 * - **"Xuất file Excel"** — the only export is the ORDERS workbook
 *   (`GET /admin/stats/export-excel`, routes/stats.ts:14) → no review sheet →
 *   omitted. **"Cập nhật ảnh/video thực tế"** (bulk) — no bulk endpoint → omitted.
 * - **Row "Đã xác thực đơn #ST3D-2026-0142" / SKU / "Tiêu chí" score lines** —
 *   `Review.order` is not populated on this route (populate = user, product —
 *   reviewService.ts:111-113) and the model has no SKU/criteria fields →
 *   omitted; the row renders the real rating + comment + images + createdAt.
 * - **Row review-images "+2 ảnh gốc" overflow chip** — all thumbnails render
 *   inline (C7 `resolveImageUrl`).
 *
 * PERMANENT DELETE: designed confirm dialog kept (survey §1.8 — the screen's
 * own dialog is the verbatim template): title "Xóa vĩnh viễn đánh giá của …?",
 * "Hành động nguy hiểm — Dữ liệu không thể khôi phục sau khi xóa", required
 * confirm checkbox, footer "Hủy bỏ" / "Xóa đánh giá vĩnh viễn";
 * role="alertdialog" + focus trap + Escape from shadcn AlertDialog (Plan 2 /
 * overlays-spec.html:70,140). The designed preview line "Đơn hàng #ST3D-…" is
 * dropped (fabricated format, no populated order).
 *
 * SERVER BEHAVIOR (surfaced honestly): `adminRemove` deletes the review AND
 * recomputes the denormalized `Product.rating`/`reviewCount`
 * (reviewService.ts:120-125 + 127-137), so the review disappears from the
 * storefront product page (`GET /reviews/product/:id`, reviewService.ts:8-15)
 * immediately — stated in the dialog copy.
 *
 * ERROR DISCIPLINE (contract §4): 409 → global toast ONLY (apiClient.ts:32-33,
 * never re-rendered inline); 400/403/404 → inline honest message inside the
 * confirm dialog (decision #6).
 */

function StarRow({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn(
            'size-3.5',
            rating >= i ? 'fill-warning text-warning' : 'fill-muted text-muted',
          )}
        />
      ))}
    </div>
  )
}

function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="border-border">
          {['Sản phẩm in 3D', 'Khách hàng', 'Số sao & Tiêu chí', 'Nội dung nhận xét & Ảnh thực tế', 'Ngày gửi', 'Thao tác'].map((h) => (
            <TableHead key={h} className="text-muted-foreground whitespace-nowrap">{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: rows }).map((_, i) => (
          <TableRow key={i} className="border-border">
            <TableCell><Skeleton className="h-10 w-32 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-4 w-24 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-4 w-20 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-14 w-56 bg-muted" /></TableCell>
            <TableCell><Skeleton className="h-4 w-24 bg-muted" /></TableCell>
            <TableCell><Skeleton className="size-11 rounded-lg bg-muted" /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export default function AdminReviewsPage() {
  useDocumentTitle('Quản lý đánh giá')
  const [reviews, setReviews] = useState<Review[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  /** Row targeted by the permanent-delete confirm (screen dialog, decision #7). */
  const [deleteTarget, setDeleteTarget] = useState<Review | null>(null)
  const [confirmChecked, setConfirmChecked] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    reviewApi
      .adminList({ page, limit: 10, search: debouncedSearch || undefined })
      .then((res) => {
        if (cancelled) return
        setReviews(res.data)
        setMeta(res.pagination)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [page, debouncedSearch])

  const openDelete = (review: Review) => {
    setDeleteTarget(review)
    setConfirmChecked(false)
    setDeleteError('')
  }

  /**
   * Real endpoint `DELETE /api/reviews/admin/:id` (routes/review.ts:14).
   * 409 → silent (global toast only, decision #6); 400/403/404 → inline in dialog.
   */
  const handleDelete = async (id: string) => {
    setDeleting(true)
    setDeleteError('')
    try {
      await reviewApi.adminRemove(id)
      toast.success('Xóa đánh giá thành công')
      setDeleteTarget(null)
      reviewApi
        .adminList({ page, limit: 10, search: debouncedSearch || undefined })
        .then((res) => {
          setReviews(res.data)
          setMeta(res.pagination)
        })
        .catch(() => {})
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.status === 409) {
        setDeleteTarget(null) // global toast already shown (apiClient.ts:32-33)
        return
      }
      setDeleteError(info.message)
    } finally {
      setDeleting(false)
    }
  }

  const nameOf = (review: Review) =>
    (typeof review.user === 'object' ? review.user.fullname : '') || 'Khách hàng'
  const productOf = (review: Review) =>
    (typeof review.product === 'object'
      ? (review.product as { _id: string; name: string; slug: string; images?: string[] })
      : null)

  const firstItem = meta ? (meta.page - 1) * meta.limit + 1 : 0
  const lastItem = meta ? Math.min(meta.page * meta.limit, meta.total) : 0
  const hasSearch = debouncedSearch.trim() !== ''
  const targetProduct = deleteTarget ? productOf(deleteTarget) : null

  return (
    <div className="space-y-6">
      {/* Header: breadcrumb + H1 + moderation badge + description (screen copy verbatim). */}
      <div className="min-w-0">
        <nav className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label="Đường dẫn trang">
          <span>STORE 3D</span>
          <ChevronRight className="size-3" />
          <span className="text-foreground">Đánh giá sản phẩm</span>
        </nav>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Đánh giá sản phẩm</h1>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
            <ShieldCheck className="size-3.5" />
            Chế độ kiểm duyệt
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Theo dõi, phân tích chất lượng in ấn 3D Resin/FDM và phản hồi trải nghiệm mua sắm của khách hàng.
        </p>
      </div>

      {/* KPI: 1 honest card (`pagination.total`); average/photos/star-spectrum cards omitted (ledger). */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card/50 p-4 transition-colors hover:border-primary/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Tổng đánh giá</span>
            <span className="flex size-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
              <Star className="size-4" />
            </span>
          </div>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-primary">{meta ? meta.total : '…'}</span>
            <span className="text-xs text-muted-foreground">đánh giá</span>
          </p>
        </div>
        {/* Omitted: "Điểm trung bình", "Có ảnh / video", "Cần phản hồi" — no aggregate/reply source (ledger). */}
      </section>

      {/* ==================== MAIN PANEL: search (server `comment`) + table ==================== */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card/50">
        <div className="flex flex-col gap-2 border-b border-border bg-muted/30 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:min-w-[240px]">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo nội dung đánh giá..."
              className="pl-9"
            />
          </div>
          <p className="text-[10px] text-muted-foreground lg:text-right">
            Tìm kiếm theo nội dung nhận xét (máy chủ)
          </p>
          {/* Omitted: star dropdown / product dropdown / "Có ảnh" toggle / "Xuất file Excel" (ledger). */}
        </div>

        {loading ? (
          <TableSkeleton />
        ) : reviews.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-muted">
              <SearchX className="size-7 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">
                {hasSearch ? 'Không tìm thấy đánh giá' : 'Chưa có đánh giá nào'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {hasSearch
                  ? 'Thử thay đổi từ khóa tìm kiếm của bạn.'
                  : 'Các đánh giá của khách hàng sẽ xuất hiện tại đây sau khi đơn hàng hoàn tất.'}
              </p>
            </div>
            {hasSearch && (
              <Button variant="outline" size="sm" onClick={() => setSearch('')} className="mt-1 min-h-11">
                Xóa bộ lọc
              </Button>
            )}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border">
                <TableHead className="text-muted-foreground min-w-[200px]">Sản phẩm in 3D</TableHead>
                <TableHead className="text-muted-foreground min-w-[140px]">Khách hàng</TableHead>
                <TableHead className="text-muted-foreground min-w-[120px] whitespace-nowrap">Số sao &amp; Tiêu chí</TableHead>
                <TableHead className="text-muted-foreground min-w-[280px]">Nội dung nhận xét &amp; Ảnh thực tế</TableHead>
                <TableHead className="text-muted-foreground whitespace-nowrap">Ngày gửi</TableHead>
                <TableHead className="text-muted-foreground text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reviews.map((review) => {
                const product = productOf(review)
                const productImage = product?.images?.[0]
                return (
                  <TableRow key={review._id} className="border-border hover:bg-muted/40 align-top">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="size-11 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                          {productImage ? (
                            <img
                              src={resolveImageUrl(productImage)}
                              alt={product?.name ?? ''}
                              loading="lazy"
                              className="size-full object-cover"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center">
                              <ImageOff className="size-4 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        <span className="max-w-[170px] text-xs font-medium leading-snug text-foreground">
                          {product?.name ?? 'Không rõ'}
                        </span>
                      </div>
                      {/* Omitted: SKU / material line — no such fields on Review (ledger). */}
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-bold text-foreground">{nameOf(review)}</div>
                      {/* Omitted: email + "Đã xác thực đơn #…" — user populate = fullname/avatar only
                          and `order` is not populated (reviewService.ts:111-113, ledger). */}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <StarRow rating={review.rating} />
                        <span className="font-mono text-xs font-bold text-foreground">{review.rating}.0</span>
                      </div>
                      {/* Omitted: "Tiêu chí" score lines (Độ sắc nét…) — no criteria fields (ledger). */}
                    </TableCell>
                    <TableCell>
                      {review.comment && (
                        <p className="max-w-[420px] text-xs leading-relaxed whitespace-pre-line text-foreground">
                          {review.comment}
                        </p>
                      )}
                      {review.images.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {review.images.map((img, i) => (
                            <img
                              key={i}
                              src={resolveImageUrl(img)}
                              alt=""
                              loading="lazy"
                              className="bg-muted size-12 rounded-lg object-cover"
                            />
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      <div className="font-mono">{formatDateTime(review.createdAt)}</div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openDelete(review)}
                        aria-label={`Xóa vĩnh viễn đánh giá của ${nameOf(review)}`}
                        title="Xóa đánh giá"
                        className="size-11 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                      {/* Omitted: reply + pin actions — no endpoints (ledger). */}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}

        {meta && meta.total > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 sm:flex-row sm:px-6">
            <p className="text-xs text-muted-foreground">
              Hiển thị <span className="font-mono font-bold text-foreground">{firstItem} - {lastItem}</span> trên{' '}
              <span className="font-mono font-bold text-primary">{meta.total}</span> đánh giá
            </p>
            <Pagination meta={meta} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* ============ PERMANENT DELETE CONFIRM — screen dialog verbatim (admin-reviews.html:208-219);
          role/focus trap/Escape = shadcn AlertDialog → role="alertdialog" (overlays-spec.html:70,140). */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null)
            setConfirmChecked(false)
            setDeleteError('')
          }
        }}
      >
        <AlertDialogContent className="border-destructive/40 sm:max-w-lg">
          <AlertDialogHeader className="flex-row items-start gap-3.5 text-left">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
              <Trash2 className="size-5" />
            </span>
            <div className="flex-1 space-y-1.5">
              <AlertDialogTitle className="leading-snug">
                Xóa vĩnh viễn đánh giá của {deleteTarget ? nameOf(deleteTarget) : ''}?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs leading-relaxed text-destructive">
                Hành động nguy hiểm — Dữ liệu không thể khôi phục sau khi xóa
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>

          <div className="space-y-3 text-xs">
            <p className="leading-relaxed text-muted-foreground">
              Đánh giá này sẽ bị gỡ bỏ ngay lập tức khỏi hệ thống STORE 3D. Thao tác này sẽ trực tiếp làm
              thay đổi điểm đánh giá trung bình của sản phẩm{' '}
              <span className="font-medium text-foreground">{targetProduct?.name ?? 'này'}</span> và không thể hoàn tác.
            </p>

            {/* Review preview — real values only (order line dropped, ledger). */}
            <div className="rounded-xl border border-border bg-muted/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-foreground">{deleteTarget ? nameOf(deleteTarget) : ''}</span>
                <span className="flex items-center gap-1.5">
                  <span className="text-warning" aria-hidden>★★★★★</span>
                  <span className="font-mono font-bold">{deleteTarget ? deleteTarget.rating : ''}.0</span>
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                “{deleteTarget?.comment || '(không có nội dung nhận xét)'}”
              </p>
              <p className="mt-1.5 font-mono text-[10px] text-muted-foreground">
                {deleteTarget ? `Gửi lúc ${formatDateTime(deleteTarget.createdAt)}` : ''}
              </p>
            </div>

            <label htmlFor="review-delete-confirm" className="flex cursor-pointer items-start gap-2.5 leading-relaxed">
              <Checkbox
                id="review-delete-confirm"
                checked={confirmChecked}
                onCheckedChange={(v) => setConfirmChecked(v === true)}
                className="mt-0.5 data-[state=checked]:border-destructive data-[state=checked]:bg-destructive"
              />
              <span className="text-[11px] text-muted-foreground">
                Vui lòng xác nhận rằng đánh giá này vi phạm quy chuẩn kiểm duyệt hoặc đã được khách hàng gửi
                văn bản yêu cầu gỡ bỏ.
              </span>
            </label>

            {deleteError && (
              <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] font-medium text-destructive">
                {deleteError}
              </p>
            )}
          </div>

          <AlertDialogFooter className="mt-1 border-t border-border/60 pt-3">
            <AlertDialogCancel disabled={deleting} className="min-h-11">Hủy bỏ</AlertDialogCancel>
            <AlertDialogAction
              disabled={!confirmChecked || deleting}
              className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
              onClick={(e) => {
                // Always block Radix auto-close: inline errors (400/403/404) must stay visible;
                // success closes the dialog explicitly in handleDelete (decision #6).
                e.preventDefault()
                if (!confirmChecked || deleting) return
                if (deleteTarget) void handleDelete(deleteTarget._id)
              }}
            >
              <Trash2 className="size-4" />
              {deleting ? 'Đang xóa...' : 'Xóa đánh giá vĩnh viễn'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
