import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bold,
  CheckCircle2,
  ChevronRight,
  Code,
  Eye,
  EyeOff,
  Heading1,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Quote,
  Search,
  SearchX,
  Strikethrough,
  Table as TableIcon,
  Trash2,
} from 'lucide-react'
import { newsApi } from '@/services'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { getApiErrorInfo } from '@/lib/apiError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pagination } from '@/components/common/pagination'
import { EmptyState } from '@/components/common/empty-state'
import { formatDate, resolveImageUrl } from '@/lib'
import { parseMarkdownToHtml } from '@/lib/markdown'
import { toast } from 'sonner'
import type { News, PaginationMeta } from '@/types'

/**
 * PLAN 6 T7 — News admin rebuilt to `.stitch/designs/admin-news.html` (+png)
 * (plan decisions #3/#4/#5/#6/#7 · survey §1.10). T1 document title kept
 * ("Bài viết", admin-layout PAGE_TITLES:31).
 *
 * SERVER CONTRACT (cited):
 * - List `GET /api/news/admin/all` (routes/news.ts:15 — requireAuth+requireAdmin
 *   + `newsQuerySchema`: page · limit≤50 · search · category · status —
 *   validators/news.ts:15-21). Wired: `page`, `limit:50` (validator hard cap),
 *   `search` (apiFeatures `searchFields: ['title','excerpt']`, newsService.ts:26),
 *   `status`. Payload shapes byte-equivalent to the legacy page (same
 *   `newsApi.adminList(params)` Record, only server-supported keys added).
 * - Create/Update/Delete `POST/PUT/DELETE /api/news/admin[/:id]`
 *   (routes/news.ts:17-19) validated by `createNewsSchema`/`updateNewsSchema`
 *   (validators/news.ts:3-13): title 2–300 · excerpt ≤500 · content required ·
 *   thumbnail · category default 'general' · author default 'Store3D' ·
 *   **status enum `draft|published`** (:10). The editor still sends the SAME
 *   `NewsForm` object the legacy page sent (handleSave byte-equivalent payload).
 * - Slug = server-owned (`News` pre-validate slugify models/News.ts:72-85 +
 *   `ensureUniqueSlug` newsService.ts:103-113) → READ-ONLY display, never in the
 *   payload (T4 precedent product-edit-page.tsx:430-453).
 * - Draft-leak guard (server-side): public `list` filters `{status:'published'}`
 *   (newsService.ts:27) and public `getBySlug` is published-only (GAP-12 seam
 *   publicNewsSlugQuery :11-13, throw 404 :43) → a draft NEVER reaches `/tin-tuc`
 *   (live-verified in the T7 round-trip report).
 *
 * SERVER-SUPPORTED vs SCREEN (decision #5):
 * - **Category chips** ("Tất cả bài viết / Cẩm nang in 3D / Tin tức công nghệ /
 *   Hậu trường chế tác / Đánh giá vật liệu", admin-news.html:295-299): the route
 *   DOES accept `category` (newsQuerySchema:19) but the client wrapper
 *   `newsApi.adminList` (services/index.ts:245-249) does not expose it and T7
 *   scope allows editing ONLY these 2 pages; the designed labels are also not
 *   server category values (seeded = general/3d-printing/filament/tips —
 *   survey §1.10, seed.ts:226-541) → chip row OMITTED (wrapper-addendum
 *   candidate; filter by category remains available on the public `/tin-tuc`).
 * - Search copy: the designed topbar placeholder promises author search; the
 *   server greps title+excerpt ONLY (newsService.ts:26) → honest placeholder +
 *   machine note (reviews-page T6 precedent).
 * - "Chờ duyệt (0)" option (admin-news.html:308): no such enum value
 *   (draft|published only, validators/news.ts:10) → omitted.
 * - "Mới nhất" sort button (:312-315): the admin list sort is FIXED server-side
 *   (`sort: '-createdAt'`, newsService.ts:38) → rendered as a static label (no
 *   dead control, no client re-sorting of server-ordered data).
 *
 * HONEST-OMIT ledger — `News` model has NO field for these screen slots
 * (models/News.ts:8-20); none rendered, each JSDoc'd at its site below:
 * - "Lượt xem" column (:331) — no views/viewCount field → column omitted.
 * - "#BV-2025-081" article code (row :345 + editor H2 :543) — no code field →
 *   omitted; the real `slug` is shown instead.
 * - "Tác giả & Chức vụ" role sub-line ("Ban chế tác xưởng") — no role field →
 *   author name only.
 * - Row action "Nhân bản" (content_copy :372) — no duplicate endpoint
 *   (routes/news.ts) → omitted.
 * - Tags block "+ Thêm tag" (:677-697) + "Tiện ích kèm bài" checkboxes (Ghim
 *   bài / bình luận / sản phẩm liên quan, :709-724) — no tags/pinned/comments/
 *   related fields (survey §1.10 honest-omit list) → omitted.
 * - "Chuyển vào lưu trữ" archive (:734) + "Tự động lưu nháp lúc 14:32:05" (no
 *   autosave endpoint) (:730) → omitted.
 * - "1200x630px, tối đa 5MB" upload hint (:648) — thumbnail mechanism here is
 *   the LEGACY URL input (kept, C7-passed through `resolveImageUrl`); this form
 *   has no upload → hint omitted.
 * - Author persona `<select>` (:701-706) — `author` is free text (default
 *   'Store3D', validators/news.ts:9) → editable input (legacy mechanism kept).
 * - Design editor subtitle for drafts + "#BV" pagination mocks — real
 *   `pagination` envelope rendered; subtitle only for published (screen copy
 *   claims public visibility, untrue for drafts).
 *
 * DIVERGENCE (logged): the screen says "Nội dung bài viết (Markdown)" with a
 * markdown toolbar, but the stored pipeline is HTML — seed writes `<h2>` markup
 * (server/src/services/seed.ts:207,235,284…) and the storefront detail renders
 * `parseMarkdownToHtml(news.content).html` via dangerouslySetInnerHTML
 * (news-detail-page.tsx:326-329,489-491), which only post-processes h2/h3 ids
 * (lib/markdown.ts:15-36) and never converts md→html. So: the textarea keeps
 * writing the raw source UNTRANSFORMED (legacy `NewsForm.content` byte-preserved),
 * the toolbar emits the HTML tags the pipeline actually renders, and
 * "Xem trước (Preview)" / "Xem trước HTML" runs the SAME renderer as the
 * storefront detail for a true preview. Screen labels kept verbatim (C2).
 *
 * ERROR DISCIPLINE (contract §4, decision #6): 409 → global toast ONLY
 * (apiClient.ts:32-33, never inline); 400/403/404 → inline in the editor dialog,
 * toast for row actions. Delete = confirm dialog (decision #7: existing
 * AlertDialog confirm — overlays-spec pattern, role="alertdialog", Escape +
 * focus trap).
 */

interface NewsForm {
  title: string
  excerpt: string
  content: string
  thumbnail: string
  category: string
  author: string
  status: 'draft' | 'published'
}

const EMPTY: NewsForm = {
  title: '',
  excerpt: '',
  content: '',
  thumbnail: '',
  category: 'general',
  author: 'Store3D',
  status: 'draft',
}

const CATEGORIES = [
  { value: 'general', label: 'Tin tức' },
  { value: '3d-printing', label: 'In 3D' },
  { value: 'fdm', label: 'FDM' },
  { value: 'resin', label: 'Resin/SLA' },
  { value: 'filament', label: 'Filament' },
  { value: 'tips', label: 'Tips & Tricks' },
]

/** VN labels for the real `category` slugs (map byte-copied from the public page, news-page.tsx:59-66). */
const CATEGORY_LABELS: Record<string, string> = {
  '3d-printing': 'In 3D',
  fdm: 'FDM',
  resin: 'Resin/SLA',
  filament: 'Filament',
  tips: 'Tips & Tricks',
  general: 'Tin tức',
}

/** Screen status chips (admin-news.html:359 "Đã đăng", :494 "Bản nháp"). */
const STATUS_LABELS: Record<News['status'], string> = {
  published: 'Đã đăng',
  draft: 'Bản nháp',
}

/* ------------------------- Markdown/HTML source toolbar ------------------------- */

type SourceTool =
  | 'bold'
  | 'italic'
  | 'strike'
  | 'code'
  | 'link'
  | 'image'
  | 'h2'
  | 'h3'
  | 'quote'
  | 'ul'
  | 'ol'
  | 'table'

const WRAP_TOOLS: Partial<Record<SourceTool, { open: string; close: string; placeholder: string }>> = {
  bold: { open: '<strong>', close: '</strong>', placeholder: 'in đậm' },
  italic: { open: '<em>', close: '</em>', placeholder: 'in nghiêng' },
  strike: { open: '<del>', close: '</del>', placeholder: 'gạch ngang' },
  code: { open: '<code>', close: '</code>', placeholder: 'mã' },
  link: { open: '<a href="https://">', close: '</a>', placeholder: 'liên kết' },
  image: { open: '<img src="https://" alt="', close: '" />', placeholder: 'ảnh' },
}

const BLOCK_TOOLS: Partial<Record<SourceTool, { open: string; close: string; joiner: string }>> = {
  h2: { open: '<h2>', close: '</h2>', joiner: '\n' },
  h3: { open: '<h3>', close: '</h3>', joiner: '\n' },
  quote: { open: '<blockquote>', close: '</blockquote>', joiner: '\n' },
  ul: { open: '<ul>\n<li>', close: '</li>\n</ul>', joiner: '</li>\n<li>' },
  ol: { open: '<ol>\n<li>', close: '</li>\n</ol>', joiner: '</li>\n<li>' },
}

const TABLE_SNIPPET =
  '<table>\n  <thead>\n    <tr><th>Cột 1</th><th>Cột 2</th></tr>\n  </thead>\n  <tbody>\n    <tr><td></td><td></td></tr>\n  </tbody>\n</table>\n'

/** Toolbar actions only INSERT around the current selection — existing content is never rewritten. */
export default function AdminNewsPage() {
  useDocumentTitle('Bài viết')
  const [newsList, setNewsList] = useState<News[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<News | null>(null)
  const [form, setForm] = useState<NewsForm>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  /** Real per-status totals from the server (`status` query on the admin list, limits=1). */
  const [counts, setCounts] = useState<{ total: number; published: number; draft: number } | null>(null)
  /** Editor view state (screen toggle "Mã nguồn Markdown" / "Xem trước HTML"). */
  const [editorMode, setEditorMode] = useState<'source' | 'preview'>('source')
  /** Screen "Toàn màn hình" toolbar action — expands the source area only (view state). */
  const [editorFull, setEditorFull] = useState(false)
  const contentRef = useRef<HTMLTextAreaElement>(null)
  const thumbInputRef = useRef<HTMLInputElement>(null)

  const load = useCallback((pageToLoad = page) => {
    setLoading(true)
    const params: Record<string, string | number> = { page: pageToLoad, limit: 50 }
    // Legacy sentinel 'all' used to be sent as a real `status` filter (server
    // matched nothing → choosing "Tất cả" emptied the table). Strip it here.
    if (statusFilter && statusFilter !== 'all') params.status = statusFilter
    if (debouncedSearch) params.search = debouncedSearch
    newsApi
      .adminList(params)
      .then((res) => {
        setNewsList(res.data)
        setMeta(res.pagination)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [page, statusFilter, debouncedSearch])

  /** Header chips "Tổng: N bài / N đã xuất bản / N bản nháp" = real server totals (decision #4). */
  const loadCounts = () => {
    Promise.all([
      newsApi.adminList({ limit: 1 }),
      newsApi.adminList({ limit: 1, status: 'published' }),
      newsApi.adminList({ limit: 1, status: 'draft' }),
    ])
      .then(([all, published, draft]) =>
        setCounts({
          total: all.pagination.total,
          published: published.pagination.total,
          draft: draft.pagination.total,
        })
      )
      .catch(() => {})
  }

  // Search/filter changes reset to page 1 (reviews-page T6 pattern); the fetch
  // effect keys on every server-supported param.
  useEffect(() => {
    setPage(1)
  }, [statusFilter, debouncedSearch])

  useEffect(() => {
    load(page)
  }, [load, page])

  useEffect(() => {
    loadCounts()
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(timer)
  }, [search])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY)
    setError('')
    setEditorMode('source')
    setEditorFull(false)
    setDialogOpen(true)
  }

  const openEdit = (n: News) => {
    setEditing(n)
    setForm({
      title: n.title,
      excerpt: n.excerpt,
      content: n.content,
      thumbnail: n.thumbnail,
      category: n.category,
      author: n.author,
      status: n.status,
    })
    setError('')
    setEditorMode('source')
    setEditorFull(false)
    setDialogOpen(true)
  }

  /**
   * PRESERVED logic byte-equivalent (same validations, same `NewsForm` payload to
   * `newsApi.adminCreate/adminUpdate` — validators/news.ts:3-13). Delta vs legacy:
   * `status` now comes from the screen's own action pair "Lưu nháp" (draft) /
   * "Đăng bài / Cập nhật" (published) instead of a status <select> (the screen
   * ships no status select — admin-news.html:552-563).
   */
  const handleSave = async (nextStatus: News['status']) => {
    setError('')
    if (!form.title.trim()) {
      setError('Vui lòng nhập tiêu đề')
      return
    }
    if (!form.content.trim()) {
      setError('Vui lòng nhập nội dung')
      return
    }
    setSaving(true)
    const payload: NewsForm = { ...form, status: nextStatus }
    try {
      if (editing) {
        await newsApi.adminUpdate(editing._id, payload)
        toast.success('Cập nhật bài viết thành công')
      } else {
        await newsApi.adminCreate(payload)
        toast.success('Tạo bài viết thành công')
      }
      setDialogOpen(false)
      load()
      loadCounts()
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.kind !== 'conflict') setError(info.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await newsApi.adminRemove(id)
      toast.success('Xóa bài viết thành công')
      load()
      loadCounts()
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.kind !== 'conflict') toast.error(info.message)
    }
  }

  /**
   * Publish/draft toggle = real `status` field (enum draft|published,
   * validators/news.ts:10) through the partial update schema
   * (updateNewsSchema = createNewsSchema.partial(), :13). Screen slot:
   * the row "visibility" action button.
   */
  const toggleStatus = async (n: News) => {
    const next: News['status'] = n.status === 'published' ? 'draft' : 'published'
    try {
      await newsApi.adminUpdate(n._id, { status: next })
      toast.success(next === 'published' ? 'Đã xuất bản bài viết' : 'Đã chuyển bài viết về bản nháp')
      load()
      loadCounts()
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.kind !== 'conflict') toast.error(info.message)
    }
  }

  const applyTool = (tool: SourceTool) => {
    const value = form.content
    const ta = contentRef.current
    const start = ta?.selectionStart ?? value.length
    const end = ta?.selectionEnd ?? value.length
    const selected = value.slice(start, end)
    let next: string
    let selFrom: number
    let selTo: number

    const wrap = WRAP_TOOLS[tool]
    const block = BLOCK_TOOLS[tool]
    if (wrap) {
      const inner = selected || wrap.placeholder
      next = value.slice(0, start) + wrap.open + inner + wrap.close + value.slice(end)
      selFrom = start + wrap.open.length
      selTo = selFrom + inner.length
    } else if (block) {
      const blockStart = value.lastIndexOf('\n', Math.max(start - 1, 0)) + 1
      const nextNewline = value.indexOf('\n', end)
      const blockEnd = nextNewline === -1 ? value.length : nextNewline
      const inner = (value.slice(blockStart, blockEnd) || 'đoạn văn').split('\n').join(block.joiner)
      next = value.slice(0, blockStart) + block.open + inner + block.close + value.slice(blockEnd)
      selFrom = blockStart + block.open.length
      selTo = selFrom + inner.length
    } else {
      next = value.slice(0, start) + TABLE_SNIPPET + value.slice(end)
      selFrom = selTo = start + TABLE_SNIPPET.length
    }

    setForm({ ...form, content: next })
    requestAnimationFrame(() => {
      ta?.focus()
      ta?.setSelectionRange(selFrom, selTo)
    })
  }

  /** Preview = SAME pipeline as the storefront detail (parseMarkdownToHtml, news-detail-page.tsx:328). */
  const previewHtml = useMemo(
    () => (form.content ? parseMarkdownToHtml(form.content).html : ''),
    [form.content]
  )

  const wordCount = form.content.trim() ? form.content.trim().split(/\s+/).length : 0
  const firstItem = meta ? (meta.page - 1) * meta.limit + 1 : 0
  const lastItem = meta ? Math.min(meta.page * meta.limit, meta.total) : 0
  const hasSearchOrFilter = debouncedSearch.trim() !== '' || statusFilter !== 'all'
  const slugBase = `${window.location.origin}/tin-tuc/`

  return (
    <div className="space-y-6">
      {/* Header: breadcrumb (screen copy "STORE 3D › Truyền thông & Nội dung › Quản lý bài viết")
          + H1 + real count chips + description verbatim + primary CTA. */}
      <div className="min-w-0">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground" aria-label="Đường dẫn trang">
          <span>STORE 3D</span>
          <ChevronRight className="size-3" />
          <span>Truyền thông &amp; Nội dung</span>
          <ChevronRight className="size-3" />
          <span className="text-foreground">Quản lý bài viết</span>
        </nav>
        <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">Bài viết &amp; Cẩm nang 3D</h1>
              {/* Counts = real server totals (`pagination.total` on the admin list, decision #4). */}
              <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                Tổng: {counts ? counts.total : '…'} bài
              </span>
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                {counts ? counts.published : '…'} đã xuất bản
              </span>
              <span className="rounded-full border border-border bg-background px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {counts ? counts.draft : '…'} bản nháp
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Xuất bản tài liệu kỹ thuật, cẩm nang bảo quản resin/FDM và câu chuyện chế tác xưởng STORE 3D (hỗ trợ trực tiếp 8:30 – 21:00).
            </p>
          </div>
          <Button onClick={openCreate} className="min-h-11 shrink-0">
            <Plus className="size-4" />
            + Viết bài mới
          </Button>
        </div>
      </div>

      {/* Filter bar: status dropdown per screen (:301-311, real enum filter) + server search
          + fixed server sort label. Category chips OMITTED (ledger). */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card/50 p-4">
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          Bộ lọc:
        </span>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[190px]" aria-label="Lọc theo trạng thái">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Trạng thái: Tất cả</SelectItem>
            <SelectItem value="published">Đã đăng ({counts ? counts.published : '…'})</SelectItem>
            <SelectItem value="draft">Bản nháp ({counts ? counts.draft : '…'})</SelectItem>
          </SelectContent>
        </Select>
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tiêu đề hoặc tóm tắt..."
            className="pl-9"
            aria-label="Tìm bài viết"
          />
        </div>
        {/* Static label — sort is fixed server-side (`-createdAt`, newsService.ts:38); no dead control. */}
        <span
          title="Máy chủ luôn sắp xếp mới nhất trước (-createdAt)"
          className="rounded-lg border border-border bg-muted px-2.5 py-1.5 text-xs text-muted-foreground"
        >
          Mới nhất
        </span>
      </div>

      {/* ==================== DENSE TABLE (screen section 4) ==================== */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card/50">
        {loading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full bg-muted" />
            ))}
          </div>
        ) : newsList.length === 0 ? (
          <div className="p-6">
            <EmptyState
              headingLevel="h2"
              icon={hasSearchOrFilter ? <SearchX className="size-7" /> : undefined}
              title={hasSearchOrFilter ? 'Không tìm thấy bài viết' : 'Chưa có bài viết nào'}
              description={
                hasSearchOrFilter
                  ? 'Thử thay đổi từ khóa hoặc bộ lọc trạng thái của bạn.'
                  : 'Các bài viết cẩm nang & tin tức sẽ xuất hiện tại đây.'
              }
              action={
                hasSearchOrFilter ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-11"
                    onClick={() => {
                      setSearch('')
                      setDebouncedSearch('')
                      setStatusFilter('all')
                    }}
                  >
                    Xóa bộ lọc
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border">
                <TableHead className="text-muted-foreground min-w-[260px]">Tiêu đề &amp; Ảnh đại diện</TableHead>
                <TableHead className="text-muted-foreground min-w-[110px]">Danh mục</TableHead>
                <TableHead className="text-muted-foreground min-w-[120px]">Tác giả &amp; Chức vụ</TableHead>
                <TableHead className="text-muted-foreground min-w-[96px] text-center">Trạng thái</TableHead>
                <TableHead className="text-muted-foreground min-w-[96px] whitespace-nowrap text-center">Cập nhật</TableHead>
                {/* Omitted: "Lượt xem" column — News model has NO views field (models/News.ts:8-20, ledger). */}
                <TableHead className="text-muted-foreground text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {newsList.map((n) => (
                <TableRow key={n._id} className="border-border align-top hover:bg-muted/40">
                  <TableCell className="whitespace-normal">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-12 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                        {n.thumbnail ? (
                          <img
                            src={resolveImageUrl(n.thumbnail)}
                            alt=""
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center">
                            <ImageIcon className="size-4 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => openEdit(n)}
                          className="line-clamp-1 text-left text-sm font-bold text-primary hover:underline"
                        >
                          {n.title}
                        </button>
                        {/* Real field; "#BV-2025-081" code omitted (no code field, ledger). */}
                        <span className="font-mono text-[11px] text-muted-foreground">Slug: {n.slug}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center rounded border border-primary/20 bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
                      {CATEGORY_LABELS[n.category] ?? n.category}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="text-xs font-semibold text-foreground">{n.author}</div>
                    {/* Omitted: role sub-line ("Ban chế tác xưởng") — no role field (ledger). */}
                  </TableCell>
                  <TableCell className="text-center">
                    <span
                      className={
                        n.status === 'published'
                          ? 'inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success'
                          : 'inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning'
                      }
                    >
                      <span
                        aria-hidden="true"
                        className={
                          n.status === 'published' ? 'size-1.5 rounded-full bg-success' : 'size-1.5 rounded-full bg-warning'
                        }
                      />
                      {STATUS_LABELS[n.status]}
                    </span>
                  </TableCell>
                  <TableCell className="text-center text-xs whitespace-nowrap text-muted-foreground">
                    {formatDate(n.updatedAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(n)}
                        aria-label={`Chỉnh sửa bài viết "${n.title}"`}
                        title="Chỉnh sửa"
                        className="size-11 text-muted-foreground hover:text-primary"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      {/* Screen "visibility" action slot → real publish/draft toggle (status enum, ledger). */}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => void toggleStatus(n)}
                        aria-label={
                          n.status === 'published'
                            ? `Chuyển "${n.title}" về bản nháp`
                            : `Xuất bản bài viết "${n.title}"`
                        }
                        title={n.status === 'published' ? 'Chuyển về bản nháp' : 'Xuất bản'}
                        className="size-11 text-muted-foreground hover:text-foreground"
                      >
                        {n.status === 'published' ? <Eye className="size-4" /> : <EyeOff className="size-4 text-muted-foreground" />}
                      </Button>
                      {/* Omitted: "Nhân bản" (content_copy) — no duplicate endpoint (ledger). */}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Xóa bài viết "${n.title}"`}
                            title="Xóa"
                            className="size-11 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Xóa bài viết?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Bạn có chắc muốn xóa bài viết &quot;{n.title}&quot;?
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Hủy</AlertDialogCancel>
                            <AlertDialogAction
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              onClick={() => handleDelete(n._id)}
                            >
                              Xóa
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {meta && meta.total > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 sm:flex-row">
            <p className="text-xs text-muted-foreground">
              Hiển thị <span className="font-mono font-bold text-foreground">{firstItem} - {lastItem}</span> trên tổng số{' '}
              <span className="font-mono font-bold text-primary">{meta.total}</span> bài viết
            </p>
            <Pagination meta={meta} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* ==================== EDITOR (screen section 5 — open editor panel) ==================== */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
          <DialogDescription className="sr-only">
            Biên tập bài viết STORE 3D — tiêu đề, tóm tắt, nội dung và trạng thái xuất bản
          </DialogDescription>
          {/* Panel header: title + status badge + the screen's action pair. `pr-7` clears the
              built-in close X. */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pr-7 pb-4">
            <DialogHeader className="min-w-0 items-start gap-2 text-left sm:flex-row sm:items-center sm:space-y-0">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 text-primary">
                <Pencil className="size-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle className="text-base">
                    {editing ? 'Chỉnh sửa bài viết' : 'Thêm bài viết mới'}
                  </DialogTitle>
                  <span
                    className={
                      form.status === 'published'
                        ? 'rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success'
                        : 'rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[10px] font-semibold text-warning'
                    }
                  >
                    {form.status === 'published' ? 'Đang xuất bản' : 'Bản nháp'}
                  </span>
                </div>
                {form.status === 'published' && (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Phiên bản đang hoạt động công khai trên cổng tin tức Store 3D
                  </p>
                )}
                {/* Subtitle for drafts omitted — the screen copy claims public visibility,
                    untrue for a draft (ledger). */}
              </div>
            </DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                title="Lưu bài viết với trạng thái Bản nháp"
                onClick={() => void handleSave('draft')}
                disabled={saving}
                className="min-h-11"
              >
                Lưu nháp
              </Button>
              <Button
                variant="outline"
                size="sm"
                aria-pressed={editorMode === 'preview'}
                onClick={() => setEditorMode(editorMode === 'preview' ? 'source' : 'preview')}
                className="min-h-11"
              >
                <Eye className="size-3.5" />
                {editorMode === 'preview' ? 'Mã nguồn Markdown' : 'Xem trước (Preview)'}
              </Button>
              <Button
                size="sm"
                title="Xuất bản bài viết (trạng thái Đã đăng)"
                onClick={() => void handleSave('published')}
                disabled={saving}
                className="min-h-11"
              >
                <CheckCircle2 className="size-3.5" />
                {saving ? 'Đang lưu...' : 'Đăng bài / Cập nhật'}
              </Button>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-destructive/50 bg-destructive/5 px-4 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          {/* Form canvas — screen 2-column bento grid (lg:grid-cols-12). */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Main column (8): title, slug (read-only), excerpt, source editor. */}
            <div className="min-w-0 space-y-5 lg:col-span-8">
              <div className="space-y-1.5">
                <Label htmlFor="news-title" className="text-xs font-bold uppercase tracking-wider">
                  Tiêu đề bài viết <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="news-title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Tiêu đề bài viết"
                  className="font-semibold"
                />
              </div>

              {/* Slug = server-owned (models/News.ts:72-85 + ensureUniqueSlug) → READ-ONLY
                  (T4 precedent product-edit-page.tsx:430-453); never sent in the payload. */}
              <div className="space-y-1.5">
                <Label htmlFor="news-slug" className="text-xs font-bold uppercase tracking-wider">
                  Đường dẫn tĩnh (Slug URL)
                </Label>
                <div className="flex min-w-0">
                  <span className="hidden shrink-0 items-center rounded-l-lg border border-r-0 border-border bg-muted px-3 font-mono text-xs text-muted-foreground sm:inline-flex">
                    {slugBase}
                  </span>
                  <Input
                    id="news-slug"
                    readOnly
                    value={editing?.slug ?? ''}
                    placeholder="Tự động sinh từ tiêu đề khi lưu"
                    className="min-w-0 font-mono text-xs text-primary sm:rounded-l-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="news-excerpt" className="text-xs font-bold uppercase tracking-wider">
                    Tóm tắt bài viết (Excerpt / Meta SEO)
                  </Label>
                  {/* Real validator max (createNewsSchema.excerpt ≤500, validators/news.ts:5);
                      the screen's "158/160 ký tự gợi ý" is not a server rule. */}
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {form.excerpt.length}/500 ký tự
                  </span>
                </div>
                <Textarea
                  id="news-excerpt"
                  value={form.excerpt}
                  onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                  placeholder="Mô tả ngắn gọn nội dung bài viết..."
                  rows={3}
                  maxLength={500}
                />
              </div>

              {/* Body editor — screen labels verbatim; raw source preserved (ledger DIVERGENCE). */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="news-content" className="text-xs font-bold uppercase tracking-wider">
                    Nội dung bài viết (Markdown)
                  </Label>
                  <div className="flex items-center gap-1 rounded-lg border border-border bg-muted p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setEditorMode('source')}
                      aria-pressed={editorMode === 'source'}
                      className={
                        editorMode === 'source'
                          ? 'rounded bg-background px-2.5 py-1 font-semibold text-primary'
                          : 'rounded px-2.5 py-1 text-muted-foreground hover:text-foreground'
                      }
                    >
                      Mã nguồn Markdown
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorMode('preview')}
                      aria-pressed={editorMode === 'preview'}
                      className={
                        editorMode === 'preview'
                          ? 'rounded bg-background px-2.5 py-1 font-semibold text-primary'
                          : 'rounded px-2.5 py-1 text-muted-foreground hover:text-foreground'
                      }
                    >
                      Xem trước HTML
                    </button>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-muted/40">
                  {/* Toolbar — screen buttons verbatim (titles), emits the HTML the pipeline renders. */}
                  <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted p-1.5">
                    <ToolButton label="In đậm (Bold)" onClick={() => applyTool('bold')}><Bold className="size-4" /></ToolButton>
                    <ToolButton label="In nghiêng (Italic)" onClick={() => applyTool('italic')}><Italic className="size-4" /></ToolButton>
                    <ToolButton label="Gạch ngang" onClick={() => applyTool('strike')}><Strikethrough className="size-4" /></ToolButton>
                    <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
                    <ToolButton label="Heading 1" onClick={() => applyTool('h2')}><Heading1 className="size-4" /></ToolButton>
                    <ToolButton label="Heading 2" onClick={() => applyTool('h3')}><Heading2 className="size-4" /></ToolButton>
                    <ToolButton label="Trích dẫn" onClick={() => applyTool('quote')}><Quote className="size-4" /></ToolButton>
                    <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
                    <ToolButton label="Danh sách gạch đầu dòng" onClick={() => applyTool('ul')}><List className="size-4" /></ToolButton>
                    <ToolButton label="Danh sách số" onClick={() => applyTool('ol')}><ListOrdered className="size-4" /></ToolButton>
                    <ToolButton label="Chèn liên kết" onClick={() => applyTool('link')}><Link2 className="size-4" /></ToolButton>
                    <ToolButton label="Chèn ảnh 3D" onClick={() => applyTool('image')}><ImageIcon className="size-4" /></ToolButton>
                    <ToolButton label="Bảng biểu" onClick={() => applyTool('table')}><TableIcon className="size-4" /></ToolButton>
                    <ToolButton label="Khối Code" onClick={() => applyTool('code')}><Code className="size-4" /></ToolButton>
                    <span className="flex-1" />
                    <ToolButton
                      label="Toàn màn hình"
                      aria-pressed={editorFull}
                      onClick={() => setEditorFull((v) => !v)}
                    >
                      {editorFull ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                    </ToolButton>
                  </div>

                  {editorMode === 'source' ? (
                    <Textarea
                      id="news-content"
                      ref={contentRef}
                      value={form.content}
                      onChange={(e) => setForm({ ...form, content: e.target.value })}
                      placeholder="Nội dung bài viết (hỗ trợ HTML)..."
                      className={
                        editorFull
                          ? 'min-h-[70vh] resize-y rounded-none border-0 bg-transparent font-mono text-xs focus-visible:ring-0'
                          : 'h-64 resize-y rounded-none border-0 bg-transparent font-mono text-xs focus-visible:ring-0'
                      }
                    />
                  ) : (
                    /* Preview — SAME renderer as the storefront detail page. */
                    <div className="max-h-[70vh] overflow-y-auto p-4">
                      {previewHtml ? (
                        <div
                          className="prose prose-invert prose-sm max-w-none break-words"
                          dangerouslySetInnerHTML={{ __html: previewHtml }}
                        />
                      ) : (
                        <p className="text-sm text-muted-foreground">Chưa có nội dung để xem trước.</p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted px-3 py-2 text-[11px] text-muted-foreground">
                    <span>Markdown UTF-8 hỗ trợ tiếng Việt có dấu hoàn chỉnh</span>
                    {/* Real counts of the typed source (client-derived, no fabricated figures). */}
                    <span className="font-mono">
                      {wordCount.toLocaleString('vi-VN')} từ • {form.content.length.toLocaleString('vi-VN')} ký tự
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Side column (4): cover image (legacy URL mechanism), category, author.
                Omitted here: tags block, "Tiện ích kèm bài" checkboxes (ledger). */}
            <div className="min-w-0 space-y-5 lg:col-span-4">
              <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="news-thumbnail" className="text-xs font-bold uppercase tracking-wider">
                    Ảnh bìa bài viết
                  </Label>
                  {/* Omitted: "1200x630px, tối đa 5MB" upload hint — legacy URL input, no upload here (ledger). */}
                </div>
                <div className="group relative h-44 overflow-hidden rounded-lg border border-border bg-muted">
                  {form.thumbnail ? (
                    <img
                      key={form.thumbnail}
                      src={resolveImageUrl(form.thumbnail)}
                      alt=""
                      className="size-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  ) : (
                    <div className="flex size-full flex-col items-center justify-center gap-1 text-muted-foreground">
                      <ImageIcon className="size-6" />
                      <span className="text-[11px]">Chưa có ảnh bìa</span>
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center gap-2 bg-background/60 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-9 bg-background"
                      onClick={() => thumbInputRef.current?.focus()}
                    >
                      Thay ảnh bìa
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-9 bg-background text-destructive hover:text-destructive"
                      onClick={() => setForm({ ...form, thumbnail: '' })}
                    >
                      <Trash2 className="size-3.5" />
                      Xóa
                    </Button>
                  </div>
                </div>
                <Input
                  id="news-thumbnail"
                  ref={thumbInputRef}
                  value={form.thumbnail}
                  onChange={(e) => setForm({ ...form, thumbnail: e.target.value })}
                  placeholder="https://... (URL ảnh bìa)"
                  aria-label="Ảnh bìa bài viết (URL)"
                  className="font-mono text-xs"
                />
                <p className="text-[11px] italic text-muted-foreground">
                  Ảnh hiển thị trên thẻ bài viết mạng xã hội (OpenGraph) &amp; tiêu điểm trang chủ.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="news-category" className="text-xs font-bold uppercase tracking-wider">
                  Danh mục chính
                </Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger id="news-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="news-author" className="text-xs font-bold uppercase tracking-wider">
                  Tác giả bài viết
                </Label>
                <Input
                  id="news-author"
                  value={form.author}
                  onChange={(e) => setForm({ ...form, author: e.target.value })}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="border-t border-border pt-4">
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="min-h-11">
              Hủy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Toolbar button — 44px touch target; keyboard-focusable. */
function ToolButton({
  label,
  onClick,
  children,
  ...rest
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
} & React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="flex size-11 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      {...rest}
    >
      {children}
    </button>
  )
}
