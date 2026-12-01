import { useEffect, useState, useCallback, useRef } from 'react'
import {
  Box,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileArchive,
  FileText,
  Image as ImageIcon,
  Inbox,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  MailX,
  Paperclip,
  Phone,
  Search,
  Send,
  XCircle,
} from 'lucide-react'
import { contactApi, attachmentApi } from '@/services'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { getApiErrorInfo } from '@/lib/apiError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EmptyState } from '@/components/common/empty-state'
import { Pagination } from '@/components/common/pagination'
import { cn, formatDate, formatDateTime } from '@/lib'
import type { ContactRequest, PaginationMeta, Attachment } from '@/types'

/**
 * PLAN 6 T7 — Support inbox rebuilt to `.stitch/designs/admin-support.html` (+png)
 * (plan decisions #3/#4/#5/#6 · survey §1.11 · T1 document title kept:
 * "Yêu cầu hỗ trợ").
 *
 * SERVER CONTRACT (cited):
 * - List `GET /api/contact/admin` (routes/contact.ts:11 — requireAuth+requireAdmin;
 *   params page/limit/status/category/search — contactController.ts:18-29; search greps
 *   fullname+email+subject+phone+orderCode, contactService.ts).
 * - Detail `GET /api/contact/admin/:id` (routes/contact.ts:14).
 * - Status `PUT /api/contact/admin/:id/status` (routes/contact.ts:15) — NO zod
 *   validator; the enum is enforced in the controller
 *   (`Object.values(ContactStatus).includes(status)` → 400 "Trạng thái không hợp
 *   lệ", contactController.ts:39-41) against `ContactStatus`
 *   new|in_progress|resolved|rejected (models/ContactRequest.ts:3-8), and the
 *   service gates TRANSITIONS server-side (`ALLOWED_TRANSITIONS`
 *   contactService.ts:5-10 → 400 with the VN message, controller :52-54). The
 *   client-side gating below mirrors that table byte-equivalent (legacy logic
 *   preserved).
 * - Note `PUT /api/contact/admin/:id/note` (routes/contact.ts:16) — single
 *   `adminNote` string field (models/ContactRequest.ts:72-76); the service
 *   OVERWRITES it (`findByIdAndUpdate({adminNote})`, contactService.ts:134-136).
 * - Send-resolution `POST /api/contact/admin/:id/send-resolution`
 *   (routes/contact.ts:17) — body `{resolutionContent}` (400 if empty,
 *   contactController.ts:68-70). Server behavior: SAVES `resolutionContent`
 *   always; if status = new it auto-moves to in_progress (contactService.ts:143-146);
 *   then AWAITED SMTP delivery via `sendSupportReply` → `meta.emailStatus`
 *   ∈ sent|failed|not_configured (+ `emailError` when failed, controller :76-83).
 *   The UI shows that real outcome verbatim — never a fake success (legacy
 *   branches preserved byte-equivalent).
 * - SMTP status `GET /api/contact/admin/smtp-test` (routes/contact.ts:13) —
 *   env-derived `verifySmtp()`: returns `not_configured` unless MAIL_HOST,
 *   MAIL_USER AND MAIL_PASSWORD are all set (email.config.ts:8-10,34-47); a
 *   configured gateway runs `transporter.verify()` → connection_ok/auth_failed/
 *   connection_failed (:48-65).
 * - New-ticket badge `GET /api/contact/admin/new-count` (already polled by
 *   admin-layout.tsx:146-152).
 * - NO delete endpoint exists for contact requests (routes/contact.ts) → no
 *   delete UI; T7 scratch cleanup runs a node+mongoose script instead (report).
 *
 * SCREEN vs SERVER (decision #3/#5 — omitted, none rendered, JSDoc'd at site):
 * - **Attachments block "Tệp đính kèm từ khách hàng (2 tệp)"** (admin-support.html:597-635)
 *   — `ContactRequest` has NO attachments field and the public submit endpoint
 *   accepts none (validators/contact.ts:3-8) → omitted (honest-omit list #3).
 * - **"Tạm dừng" tab** (survey §1.11) — not a `ContactStatus` value → tabs map
 *   1:1 to the 4 real states; labels = screen verbatim ("Tất cả / Mới / Đang xử
 *   lý / Đã xong / Từ chối").
 * - **Category dropdown** (:328-334) — rebuilt against the real
 *   `category` enum (OrderSupport…Other) added to the model; filters the admin
 *   list with the `category` query param.
 * - **Ticket code "#TK-2025-0891"** (:521) — no ticket-code field; the real
 *   optional `orderCode` is shown instead when the customer supplied one.
 * - **"Kênh gửi: Biểu mẫu liên hệ Website"** (:579-581) — no channel field → omitted.
 * - **Location "Cầu Giấy, Hà Nội", Zalo badge, copy icons** (:526-541) — no
 *   location/channel fields → email + phone only (real fields).
 * - **Internal-note author card ("Kỹ sư Trần Đình Trọng…", timestamp) +
 *   "Đã đồng bộ với quản đốc xưởng in"** (:649-659) — `adminNote` is ONE plain
 *   string → rendered as text only, no fabricated author/time/sync claim.
 * - **Email Subject input** (:685-688) — the server sends `contact.subject`
 *   (sendSupportReply args, contactService.ts:160) with no override param → omitted.
 * - **Email formatting toolbar** (:689-719) — the body is sent to the customer
 *   as plain text verbatim (:156-166); inserting markup would leak raw tags into
 *   the email → omitted.
 * - **"Áp dụng mẫu báo giá Custom"** (:678-682) — no template source/endpoint → omitted.
 * - **"Lưu bản nháp"** (:744-747) — drafts are client-side only (survey §1.11,
 *   no field) → omitted.
 * - **"Tự động chuyển trạng thái ticket sang Đang xử lý sau khi gửi" checkbox**
 *   (:739-742) — no such parameter; the server performs it unconditionally for
 *   `new` tickets (contactService.ts:144-146) → rendered as an honest helper
 *   line instead of a fake control.
 * - **User ID row** (legacy detail) — real field but not on the screen → moved out
 *   of the layout (omitted for design fidelity).
 *
 * SERVER-DERIVED NUMBERS (decision #4): tab counts = 5× `pagination.total` from
 * `GET /contact/admin?status=…&limit=1` (server-supported params only); mailbox
 * total + "Hiển thị 1 - 6 trên 48" = real `pagination` envelope. No client math.
 *
 * ERROR DISCIPLINE (contract §4, decision #6): 409 → global toast ONLY
 * (apiClient.ts:32-33); 400 (transition denied/invalid enum) + 404 → inline
 * `role="alert"` messages with the server's own VN text (legacy code silently
 * swallowed these — surfaced honestly now).
 *
 * DELTA vs LEGACY (report): (a) search debounced 400 ms (T6 reviews pattern —
 * legacy refetched per keystroke; request shape identical); (b) status select no
 * longer fires on-change — the screen's explicit "Lưu trạng thái" button performs
 * the SAME `contactApi.adminUpdateStatus(id, status, adminNote)` call; (c) status
 * labels aligned to screen copy ("Đã giải quyết"/"Từ chối").
 */

/** Screen status pill labels for list badges + detail select (admin-support.html:357,381,429,477,554-557). */
const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  new: { label: 'Mới', color: 'bg-primary/15 text-primary' },
  in_progress: { label: 'Đang xử lý', color: 'bg-accent/15 text-accent' },
  resolved: { label: 'Đã giải quyết', color: 'bg-success/15 text-success' },
  rejected: { label: 'Từ chối', color: 'bg-destructive/15 text-destructive' },
}

/** Screen tab row — labels verbatim (:301-320); values = real `status` query params. */
const TABS: { value: string; label: string }[] = [
  { value: '', label: 'Tất cả' },
  { value: 'new', label: 'Mới' },
  { value: 'in_progress', label: 'Đang xử lý' },
  { value: 'resolved', label: 'Đã xong' },
  { value: 'rejected', label: 'Từ chối' },
]

/** Transition table — byte-equivalent mirror of the server gate (contactService.ts:5-10). */
const ALLOWED_NEXT_STATUS: Record<string, string[]> = {
  new: ['in_progress', 'rejected'],
  in_progress: ['resolved', 'rejected'],
  resolved: [],
  rejected: [],
}

const STATUS_ORDER = ['new', 'in_progress', 'resolved', 'rejected'] as const

/** Support categories — mirrors the server `ContactCategory` enum. */
const CATEGORY_LABELS: Record<string, string> = {
  order_support: 'Hỗ trợ đơn hàng',
  product: 'Sản phẩm',
  payment: 'Thanh toán',
  account: 'Tài khoản',
  voucher: 'Voucher',
  mini_game: 'Mini Game',
  feedback: 'Góp ý',
  complaint: 'Khiếu nại',
  other: 'Khác',
}

const CATEGORY_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'Tất cả danh mục' },
  ...Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label })),
]

function categoryLabel(value?: string): string {
  if (!value) return 'Khác'
  return CATEGORY_LABELS[value] ?? value
}

function getDisabledStatuses(currentStatus: string): Set<string> {
  const disabled = new Set<string>()
  const currentIdx = STATUS_ORDER.indexOf(currentStatus as typeof STATUS_ORDER[number])
  if (currentIdx === -1) return disabled

  for (let i = 0; i < STATUS_ORDER.length; i++) {
    const key = STATUS_ORDER[i]
    if (i < currentIdx) {
      disabled.add(key)
    } else if (i > currentIdx) {
      const allowed = ALLOWED_NEXT_STATUS[currentStatus] || []
      if (!allowed.includes(key)) {
        disabled.add(key)
      }
    }
  }
  return disabled
}

/** Up-to-2-letter initials (no avatar field on ContactRequest — client-side initials only). */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const picked = parts.slice(-2)
  return picked.map((p) => p.charAt(0).toUpperCase()).join('')
}

export default function AdminSupportPage() {
  useDocumentTitle('Yêu cầu hỗ trợ')
  const [contacts, setContacts] = useState<ContactRequest[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<ContactRequest | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [adminNote, setAdminNote] = useState('')
  const [resolutionContent, setResolutionContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [sendingResolution, setSendingResolution] = useState(false)
  const [resolutionStatus, setResolutionStatus] = useState<'idle' | 'success' | 'error' | 'not_configured'>('idle')
  const [resolutionErrorMsg, setResolutionErrorMsg] = useState('')
  const [smtpStatus, setSmtpStatus] = useState<{ status: string; message: string } | null>(null)
  const [smtpChecking, setSmtpChecking] = useState(false)
  /** Pending status for the screen's explicit "Lưu trạng thái" flow. */
  const [pendingStatus, setPendingStatus] = useState<string>('new')
  /** Honest inline errors (contract §4: 400/404 surface the server's own message). */
  const [statusError, setStatusError] = useState('')
  const [noteError, setNoteError] = useState('')
  /** Real per-status totals — 5× `pagination.total` (limit=1) on the admin list (decision #4). */
  const [counts, setCounts] = useState<Record<string, number> | null>(null)
  const detailRef = useRef<HTMLDivElement>(null)

  const fetchContacts = useCallback(async (page = 1) => {
    setLoading(true)
    try {
      const res = await contactApi.adminList({ page, limit: 10, status: statusFilter || undefined, category: categoryFilter || undefined, search: debouncedSearch || undefined })
      setContacts(res.data)
      setMeta(res.pagination)
    } catch {
      setContacts([])
    } finally {
      setLoading(false)
    }
  }, [statusFilter, categoryFilter, debouncedSearch])

  useEffect(() => {
    fetchContacts(1)
  }, [fetchContacts])

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(timer)
  }, [search])

  const loadCounts = useCallback(() => {
    Promise.all(
      TABS.map((t) => contactApi.adminList({ limit: 1, status: t.value || undefined }))
    )
      .then((res) => {
        const next: Record<string, number> = {}
        TABS.forEach((t, i) => {
          next[t.value] = res[i].pagination.total
        })
        setCounts(next)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    loadCounts()
  }, [loadCounts])

  const openDetail = async (id: string) => {
    setDetailLoading(true)
    setSelected(null)
    setStatusError('')
    setNoteError('')
    try {
      const data = await contactApi.adminGetById(id)
      setSelected(data)
      setAdminNote(data.adminNote || '')
      setResolutionContent(data.resolutionContent || '')
      setResolutionStatus('idle')
      setPendingStatus(data.status)
    } catch {
      /* ignore */
    } finally {
      setDetailLoading(false)
    }
  }

  /**
   * Real `PUT /api/contact/admin/:id/status` (routes/contact.ts:15) — payload
   * byte-preserved: `{ status, adminNote }` (contactApi.adminUpdateStatus).
   * 400 (transition denied) / 404 → inline server message (legacy swallowed them).
   */
  const updateStatus = async (id: string, status: string) => {
    setSaving(true)
    setStatusError('')
    try {
      const updated = await contactApi.adminUpdateStatus(id, status, adminNote)
      setSelected(updated)
      setPendingStatus(updated.status)
      setContacts((prev) => prev.map((c) => (c._id === id ? { ...c, status: updated.status as ContactRequest['status'] } : c)))
      loadCounts()
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.kind !== 'conflict') setStatusError(info.message)
    } finally {
      setSaving(false)
    }
  }

  /** Real `PUT /api/contact/admin/:id/note` (routes/contact.ts:16; overwrites the single field). */
  const saveNote = async (id: string) => {
    setSaving(true)
    setNoteError('')
    try {
      const updated = await contactApi.adminAddNote(id, adminNote)
      setSelected(updated)
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.kind !== 'conflict') setNoteError(info.message)
    } finally {
      setSaving(false)
    }
  }

  /**
   * Real `POST /api/contact/admin/:id/send-resolution` (routes/contact.ts:17).
   * Logic byte-equivalent to legacy: the outcome UI keys off the SERVER's
   * `meta.emailStatus` (sent | not_configured | failed) — an unconfigured SMTP
   * reports `not_configured` (email.config.ts:8-10), never a fake "sent".
   */
  const sendResolution = async (id: string) => {
    if (!resolutionContent.trim()) return
    setSendingResolution(true)
    setResolutionStatus('idle')
    setResolutionErrorMsg('')
    try {
      const result = await contactApi.adminSendResolution(id, resolutionContent)
      setSelected(result.data)
      setPendingStatus(result.data.status)
      setContacts((prev) => prev.map((c) => c._id === id ? result.data : c))
      loadCounts()
      const emailStatus = result.meta?.emailStatus
      if (emailStatus === 'sent') {
        setResolutionStatus('success')
      } else if (emailStatus === 'not_configured') {
        setResolutionStatus('not_configured')
        setResolutionErrorMsg('SMTP chưa được cấu hình. Vui lòng thiết lập MAIL_HOST, MAIL_USER, MAIL_PASSWORD trong .env')
      } else {
        setResolutionStatus('error')
        setResolutionErrorMsg(result.meta?.emailError || 'Gửi email thất bại. Vui lòng thử lại.')
      }
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.kind !== 'conflict') {
        setResolutionStatus('error')
        setResolutionErrorMsg(info.message)
      }
    } finally {
      setSendingResolution(false)
    }
  }

  const checkSmtp = async () => {
    setSmtpChecking(true)
    try {
      const result = await contactApi.adminSmtpTest()
      setSmtpStatus(result)
    } catch {
      setSmtpStatus({ status: 'connection_failed', message: 'Không thể kiểm tra SMTP' })
    } finally {
      setSmtpChecking(false)
    }
  }

  useEffect(() => {
    checkSmtp()
  }, [])

  useEffect(() => {
    if (selected && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [selected])

  const firstItem = meta ? (meta.page - 1) * meta.limit + 1 : 0
  const lastItem = meta ? Math.min(meta.page * meta.limit, meta.total) : 0

  /** Screen gateway label — real state only ("Sẵn sàng" when verifySmtp says connection_ok). */
  const smtpLabel = !smtpStatus
    ? 'SMTP Mail Gateway'
    : smtpStatus.status === 'connection_ok'
      ? 'SMTP Mail Gateway: Sẵn sàng'
      : smtpStatus.status === 'not_configured'
        ? 'SMTP Mail Gateway: Chưa cấu hình'
        : smtpStatus.status === 'auth_failed'
          ? 'SMTP Mail Gateway: Lỗi xác thực'
          : 'SMTP Mail Gateway: Lỗi kết nối'

  return (
    <div className="space-y-4">
      {/* Legacy honest-state banner KEPT (restyle only): shown when the gateway is not ready —
          local env has no MAIL_PASSWORD → `not_configured` is the real state (email.config.ts:8-10). */}
      {smtpStatus && smtpStatus.status !== 'connection_ok' && (
        <div className={cn('flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3',
          smtpStatus.status === 'not_configured' ? 'border-warning/30 bg-warning/5' : 'border-destructive/30 bg-destructive/5')}>
          <Loader2 className={cn('size-4', smtpChecking ? 'animate-spin text-warning' : 'text-warning')} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">
              {smtpStatus.status === 'not_configured' ? 'SMTP chưa được cấu hình' : 'Lỗi kết nối SMTP'}
            </p>
            <p className="text-xs text-muted-foreground">{smtpStatus.message}</p>
          </div>
          <Button variant="outline" size="sm" onClick={checkSmtp} disabled={smtpChecking} className="min-h-11">
            {smtpChecking ? 'Đang kiểm tra...' : 'Kiểm tra lại'}
          </Button>
        </div>
      )}

      {/* ==================== SPLIT DESK: list (left) + detail (right) ==================== */}
      <div className="grid items-start gap-4 lg:grid-cols-[21rem_minmax(0,1fr)] xl:grid-cols-[23rem_minmax(0,1fr)]">
        {/* ---------- COLUMN A: "Danh sách tiếp nhận" (screen section 3.A) ---------- */}
        <section
          aria-label="Danh sách tiếp nhận"
          className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card/50 lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)]"
        >
          <div className="border-b border-border bg-muted/30 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-foreground">
                <Inbox className="size-4 text-primary" />
                Danh sách tiếp nhận
              </h2>
              {/* Real `pagination.total` of the unfiltered list (screen "48 HỘP THƯ" slot). */}
              <span className="font-mono text-xs text-muted-foreground">
                {counts ? counts[''] : '…'} HỘP THƯ
              </span>
            </div>

            {/* Status pill tabs — screen labels verbatim; counts = real server totals. */}
            <div
              className="mt-3 flex gap-1 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="group"
              aria-label="Lọc theo trạng thái"
            >
              {TABS.map((t) => {
                const active = statusFilter === t.value
                return (
                  <button
                    key={t.value || 'all'}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(t.value)}
                    className={cn(
                      'flex min-h-11 flex-shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                      active
                        ? 'border-primary/40 bg-primary/15 font-semibold text-primary'
                        : 'border-border bg-muted text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <span>{t.label}</span>
                    <span className={cn('font-mono text-[10px]', active ? 'text-primary' : 'text-muted-foreground/70')}>
                      {counts ? counts[t.value] : '…'}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Quick filter — server `search` greps name/email/subject (contactService.ts:81-87). */}
            <div className="relative mt-2">
              <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setDebouncedSearch(search)
                }}
                placeholder="Lọc nhanh tên, mã..."
                aria-label="Lọc nhanh danh sách tiếp nhận"
                className="h-8 pl-8 text-xs"
              />
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Tìm theo tên, email, chủ đề, số điện thoại hoặc mã đơn hàng (máy chủ)
            </p>

            {/* Category filter — real `category` query param on the admin list. */}
            <div className="mt-2">
              <Select
                value={categoryFilter || 'all'}
                onValueChange={(value) => setCategoryFilter(value === 'all' ? '' : value)}
              >
                <SelectTrigger className="h-8 w-full text-xs" aria-label="Lọc theo danh mục hỗ trợ">
                  <SelectValue placeholder="Tất cả danh mục" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả danh mục</SelectItem>
                  {CATEGORY_FILTERS.filter((c) => c.value).map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Scrollable request list */}
          <div className="divide-y divide-border/60 overflow-y-auto">
            {loading ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full bg-muted" />
                ))}
              </div>
            ) : contacts.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  headingLevel="h3"
                  title={statusFilter || categoryFilter || debouncedSearch ? 'Không tìm thấy yêu cầu' : 'Chưa có yêu cầu'}
                  description={
                    statusFilter || categoryFilter || debouncedSearch
                      ? 'Thử thay đổi bộ lọc hoặc từ khóa của bạn.'
                      : 'Không có yêu cầu hỗ trợ nào.'
                  }
                />
              </div>
            ) : (
              contacts.map((c) => {
                const st = STATUS_CONFIG[c.status] || STATUS_CONFIG.new
                const isSelected = selected?._id === c._id
                return (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => void openDetail(c._id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={cn(
                      'w-full border-l-4 px-3.5 py-3 text-left transition-colors',
                      isSelected ? 'border-primary bg-muted' : 'border-transparent hover:bg-muted/50'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-[11px] font-bold text-accent">
                          {initialsOf(c.fullname)}
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-xs font-bold text-foreground">{c.fullname}</h3>
                          <span className="block truncate text-[11px] text-muted-foreground">{c.email}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-[10px] text-muted-foreground">{formatDate(c.createdAt)}</span>
                        <span className={cn('rounded px-2 py-0.5 text-[10px] font-bold', st.color)}>{st.label}</span>
                      </div>
                    </div>
                    <h4 className="mt-1.5 truncate text-xs font-semibold text-foreground">{c.subject}</h4>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {categoryLabel(c.category)}
                      </span>
                      {c.orderCode && (
                        <span className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] text-primary">
                          {c.orderCode}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">{c.message}</p>
                  </button>
                )
              })
            )}
          </div>

          {meta && meta.total > 0 && (
            <div className="border-t border-border bg-muted/20">
              <p className="px-3 pt-2 text-[11px] text-muted-foreground">
                Hiển thị <span className="font-mono text-foreground">{firstItem} - {lastItem}</span> trên{' '}
                <span className="font-mono text-foreground">{meta.total}</span>
              </p>
              <Pagination meta={meta} onPageChange={fetchContacts} />
            </div>
          )}
        </section>

        {/* ---------- COLUMN B: detail + CSKH workspace (screen section 3.B) ---------- */}
        <section aria-label="Chi tiết yêu cầu" className="min-w-0">
          {detailLoading ? (
            <div className="space-y-4 rounded-2xl border border-border bg-card/50 p-6">
              <Skeleton className="h-10 w-1/3 bg-muted" />
              <Skeleton className="h-24 w-full bg-muted" />
              <Skeleton className="h-40 w-full bg-muted" />
            </div>
          ) : !selected ? (
            <div className="rounded-2xl border border-border bg-card/50 p-6">
              <EmptyState
                headingLevel="h3"
                title="Chưa chọn yêu cầu"
                description="Chọn một yêu cầu trong danh sách tiếp nhận để xem chi tiết và xử lý."
              />
            </div>
          ) : (
            <div ref={detailRef} className="overflow-hidden rounded-2xl border border-border bg-card/50">
              {/* Detail header: name + role badge + real contact fields; gateway chip + status + save */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-muted text-sm font-bold text-primary">
                    {initialsOf(selected.fullname)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-foreground">{selected.fullname}</h2>
                      <span className="rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                        Khách hàng
                      </span>
                      <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {categoryLabel(selected.category)}
                      </span>
                      {selected.orderCode && (
                        <span className="rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                          #{selected.orderCode}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex min-w-0 items-center gap-1 break-all">
                        <Mail className="size-3 shrink-0" />
                        {selected.email}
                      </span>
                      {selected.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="size-3" />
                          {selected.phone}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* SMTP gateway chip (screen: "SMTP Mail Gateway: Sẵn sàng") — REAL state, click = re-test. */}
                  <button
                    type="button"
                    onClick={checkSmtp}
                    disabled={smtpChecking}
                    title={smtpStatus?.message || 'Kiểm tra kết nối gửi thư SMTP'}
                    className="flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-accent/50"
                  >
                    <span
                      className={cn(
                        'size-2 rounded-full',
                        smtpStatus?.status === 'connection_ok' ? 'bg-success' : smtpStatus ? 'bg-warning' : 'bg-muted-foreground/40'
                      )}
                    />
                    <span>{smtpLabel}</span>
                    {smtpChecking && <Loader2 className="size-3 animate-spin" />}
                  </button>

                  {(() => {
                    const allowed = ALLOWED_NEXT_STATUS[selected.status] || []
                    const disabledStatuses = getDisabledStatuses(selected.status)
                    if (allowed.length === 0) {
                      return (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1.5 text-xs font-medium text-success">
                            <CheckCircle2 className="size-3" />
                            Trạng thái cuối — không thể thay đổi
                          </span>
                          <Select value={selected.status} disabled>
                            <SelectTrigger className="w-[184px] opacity-60" aria-label="Trạng thái (trạng thái cuối)">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {STATUS_ORDER.map((key) => (
                                <SelectItem key={key} value={key} disabled>
                                  Trạng thái: {STATUS_CONFIG[key].label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )
                    }
                    return (
                      <Select value={pendingStatus} onValueChange={setPendingStatus} disabled={saving}>
                        <SelectTrigger className="w-[184px]" aria-label="Chọn trạng thái">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_ORDER.map((key) => (
                            <SelectItem key={key} value={key} disabled={disabledStatuses.has(key) || key === selected.status}>
                              Trạng thái: {STATUS_CONFIG[key].label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )
                  })()}

                  <Button
                    size="sm"
                    onClick={() => void updateStatus(selected._id, pendingStatus)}
                    disabled={saving || pendingStatus === selected.status}
                    className="min-h-11"
                  >
                    <CheckCircle2 className="size-3.5" />
                    Lưu trạng thái
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelected(null)}
                    aria-label="Đóng chi tiết yêu cầu"
                    className="size-9 text-muted-foreground"
                  >
                    <XCircle className="size-4" />
                  </Button>
                </div>
              </div>

              {statusError && (
                <p role="alert" className="mx-4 mt-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                  {statusError}
                </p>
              )}

              {/* Scrollable workspace */}
              <div className="space-y-6 p-4 sm:p-6">
                {/* BLOCK 1: customer message (screen copy "Yêu cầu: …" verbatim slot) */}
                <div className="rounded-xl border border-border bg-background/40 p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="truncate rounded border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-primary">
                        Yêu cầu: {selected.subject}
                      </span>
                      {/* Omitted: "Kênh gửi: Biểu mẫu liên hệ Website" — no channel field (ledger). */}
                    </div>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3" />
                      {formatDateTime(selected.createdAt)}
                    </span>
                  </div>
                   <p className="break-words text-sm leading-relaxed whitespace-pre-line text-foreground">{selected.message}</p>

                  {/* Attachments Section (restored from .stitch/designs/admin-support.html:597-635) */}
                  {Array.isArray(selected.attachments) && selected.attachments.length > 0 && (
                    <div className="mt-5 border-t border-border/60 pt-4">
                      <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Paperclip className="size-3.5" />
                        Tệp đính kèm từ khách hàng ({selected.attachments.length} tệp)
                      </h4>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {selected.attachments.map((att: Attachment | string) => {
                          if (typeof att === 'string') {
                            return (
                              <div
                                key={att}
                                className="flex items-center justify-between rounded-lg border border-border bg-background/50 p-3"
                              >
                                <span className="text-xs text-muted-foreground truncate">{att}</span>
                                <a
                                  href={attachmentApi.getDownloadUrl(att)}
                                  download
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-primary transition-colors"
                                  title="Tải xuống tệp"
                                >
                                  <Download className="size-4" />
                                </a>
                              </div>
                            )
                          }

                          const ext = att.extension ? `.${att.extension.replace(/^\./, '')}` : ''
                          const is3d = att.category === '3d_model' || ['.stl', '.obj', '.step', '.stp', '.3mf'].includes(ext)
                          const isImg = att.category === 'image' || ['.png', '.jpg', '.jpeg', '.webp'].includes(ext)
                          const isZip = att.category === 'archive' || ext === '.zip'
                          const isPdf = att.category === 'document' || ext === '.pdf'

                          const typeLabel = is3d ? '3D Mesh' : isImg ? 'Ảnh minh họa' : isZip ? 'File nén' : isPdf ? 'Tài liệu PDF' : 'Tệp đính kèm'
                          const downloadUrl = attachmentApi.getDownloadUrl(att._id)
                          const previewUrl = attachmentApi.getPreviewUrl(att._id)

                          return (
                            <div
                              key={att._id}
                              className="group flex items-center justify-between rounded-lg border border-border bg-card/50 p-3 transition-colors hover:border-primary/50"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div
                                  className={cn(
                                    'flex size-9 shrink-0 items-center justify-center rounded-lg border transition-transform group-hover:scale-105',
                                    is3d
                                      ? 'border-primary/30 bg-primary/10 text-primary'
                                      : isImg
                                        ? 'border-sky-500/30 bg-sky-500/10 text-sky-400'
                                        : isZip
                                          ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                                          : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                                  )}
                                >
                                  {is3d ? (
                                    <Box className="size-5" />
                                  ) : isImg ? (
                                    <ImageIcon className="size-5" />
                                  ) : isZip ? (
                                    <FileArchive className="size-5" />
                                  ) : (
                                    <FileText className="size-5" />
                                  )}
                                </div>
                                <div className="min-w-0 flex flex-col">
                                  <span className="truncate text-xs font-bold text-foreground max-w-[190px]">
                                    {att.originalName}
                                  </span>
                                  <span className="text-[11px] text-muted-foreground">
                                    {att.formattedSize || (att.size ? `${(att.size / (1024 * 1024)).toFixed(1)} MB` : '')} • {typeLabel}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {(isImg || isPdf) && (
                                  <a
                                    href={previewUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                                    title="Xem trước"
                                  >
                                    <Eye className="size-4" />
                                  </a>
                                )}
                                <a
                                  href={downloadUrl}
                                  download
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-primary transition-colors"
                                  title={`Tải xuống ${att.originalName}`}
                                >
                                  <Download className="size-4" />
                                </a>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* BLOCK 2: internal notes (screen heading verbatim) */}
                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <Lock className="size-4 text-warning" />
                    <h3 className="text-xs font-bold tracking-wider text-foreground uppercase">
                      Ghi chú nội bộ (Chỉ CSKH &amp; Kỹ thuật xưởng)
                    </h3>
                  </div>
                  {/* Existing note — `adminNote` is ONE plain string (models/ContactRequest.ts:72-76);
                      attributed author/timestamp card + "Đã đồng bộ…" claim omitted (ledger). */}
                  {selected.adminNote && (
                    <div className="mb-3 border-l-2 border-warning rounded-lg bg-background/60 p-3 text-xs leading-relaxed whitespace-pre-line text-muted-foreground">
                      {selected.adminNote}
                    </div>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                    <Textarea
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="Thêm ghi chú nội bộ cho ticket này..."
                      rows={3}
                      aria-label="Ghi chú nội bộ"
                      className="min-h-[80px] flex-1 resize-none"
                    />
                    <Button size="sm" onClick={() => void saveNote(selected._id)} disabled={saving} className="min-h-11 shrink-0">
                      {saving ? 'Đang lưu...' : 'Thêm ghi chú'}
                    </Button>
                  </div>
                  <p className="mt-1.5 text-[10px] text-muted-foreground">
                    Máy chủ lưu một văn bản duy nhất cho mỗi ticket — lưu mới thay thế nội dung ghi chú cũ.
                  </p>
                  {noteError && (
                    <p role="alert" className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                      {noteError}
                    </p>
                  )}
                </div>

                {/* BLOCK 3: send resolution email (screen heading verbatim) */}
                <div className="rounded-xl border border-border bg-background/40 p-5">
                  <div className="mb-3 flex items-center gap-2 border-b border-border/60 pb-3">
                    <Send className="size-4 text-primary" />
                    <h3 className="text-sm font-bold text-primary">Gửi email phản hồi khách hàng</h3>
                  </div>
                  {/* Omitted: "Áp dụng mẫu báo giá Custom" / Subject input / formatting toolbar /
                      "Lưu bản nháp" / sender line — no template/override param; body reaches the
                      customer email verbatim (ledger). */}
                  <Label htmlFor="resolution-content" className="sr-only">
                    Nội dung email phản hồi
                  </Label>
                  <Textarea
                    id="resolution-content"
                    value={resolutionContent}
                    onChange={(e) => {
                      setResolutionContent(e.target.value)
                      setResolutionStatus('idle')
                    }}
                    placeholder="Nhập nội dung xử lý để gửi cho khách hàng..."
                    rows={7}
                    className="min-h-[160px] resize-none"
                  />
                  {/* Real server behavior instead of the screen's fake checkbox (contactService.ts:144-146). */}
                  <p className="mt-1.5 text-[10px] text-muted-foreground">
                    Máy chủ tự động chuyển trạng thái ticket sang Đang xử lý sau khi gửi nếu ticket đang ở trạng thái Mới.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] text-muted-foreground">
                      Nội dung xử lý được lưu vào ticket ngay cả khi email gặp lỗi.
                    </span>
                    <Button
                      size="sm"
                      onClick={() => void sendResolution(selected._id)}
                      disabled={sendingResolution || !resolutionContent.trim()}
                      className="min-h-11"
                    >
                      {sendingResolution ? (
                        <>
                          <Send className="size-3.5 animate-pulse" />
                          Đang gửi...
                        </>
                      ) : (
                        <>
                          <Send className="size-3.5" />
                          Gửi email phản hồi
                        </>
                      )}
                    </Button>
                  </div>
                  {/* Honest outcome — legacy branches preserved byte-equivalent (no fake success). */}
                  {resolutionStatus === 'success' && (
                    <p className="mt-2 flex items-center gap-1 text-xs text-success">
                      <MailCheck className="size-3" />
                      Đã gửi email cho khách hàng
                    </p>
                  )}
                  {resolutionStatus === 'not_configured' && (
                    <p className="mt-2 flex items-center gap-1 text-xs text-warning">
                      <MailX className="size-3" />
                      {resolutionErrorMsg || 'Email chưa được cấu hình. Nội dung xử lý đã được lưu.'}
                    </p>
                  )}
                  {resolutionStatus === 'error' && (
                    <p className="mt-2 flex items-center gap-1 text-xs text-destructive">
                      <MailX className="size-3" />
                      {resolutionErrorMsg || 'Không thể gửi email. Vui lòng thử lại.'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
