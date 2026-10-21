import { useEffect, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Lock,
  LockOpen,
  RotateCcw,
  Search,
  SearchX,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  Users,
} from 'lucide-react'
import { userApi } from '@/services'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { getApiErrorInfo } from '@/lib/apiError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
import { Pagination } from '@/components/common/pagination'
import { formatDate } from '@/lib'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import type { PaginationMeta, User, UserRole } from '@/types'

/**
 * PLAN 6 T6 — honest-omit ledger for `.stitch/designs/admin-users.html`
 * (plan decisions #3/#4/#5/#6/#7 · survey §1.9; server contract = `routes/user.ts:7-13`,
 * `userController` controllers/userController.ts:8-38, `UserService`
 * services/userService.ts:59-179, `UserRole` enum models/User.ts:4-7).
 *
 * SERVER SURFACE: `GET /api/users[/:id]`, `PUT /:id/role`, `PUT /:id/active`,
 * `DELETE /:id` — router-level `requireAuth, requireAdmin` (routes/user.ts:7).
 * ALL four are wired below; nothing else exists.
 *
 * Screen slots with NO endpoint — omitted here, none rendered:
 * - **"Thêm người dùng mới" (admin user-create)** — no create endpoint on
 *   `/users` (routes/user.ts:9-13) → omitted.
 * - **Columns "Số đơn (12 đơn)" / "Tổng chi tiêu"** — no per-user order-count/
 *   spend aggregate endpoint → omitted (decision #4 forbids cross-page math).
 * - **Filters "Tất cả vai trò", "Trạng thái:", sort "Chi tiêu giảm dần / Nhiều
 *   đơn nhất"** — `UserService.list` takes only page/limit/sort/search with a
 *   FIXED `User.find()` filter (userService.ts:60-69; apiFeatures only supports
 *   `search` on searchFields) → no role/active/sort-by-spend params → omitted;
 *   **search is KEPT and is SERVER-SIDE**: `search` is a real `apiFeatures`
 *   param (utils/apiFeatures.ts:29-42,73) matched against `fullname`, `email`,
 *     `phone` (userService.ts:61) — the survey's "no server search" note for
 *   users is stale (verified in code + live `GET /api/users?search=`).
 *   "Đặt lại bộ lọc" is kept (clears the search box).
 * - **KPI "Đang hoạt động 2.389 (98.2%)" / "Tài khoản bị tạm khóa 42" +
 *   sub-lines "+14% tháng này / Vi phạm / Spam thanh toán / Tự động đình chỉ
 *   qua bot kiểm duyệt"** — no active/locked aggregate endpoint and no such bot
 *   → omitted (a page-scoped count would misrepresent the dataset, decision #4).
 *   The 2 kept cards use real values: `pagination.total` and the server-computed
 *   `meta.adminCount` (userController.ts:11-14, userService.ts:67).
 * - **"Xuất Excel (.xlsx)" / "Xuất danh sách" / "Tùy chỉnh cột"** — the only
 *   export is the ORDERS workbook (`GET /admin/stats/export-excel`) and there is
 *   no column-config state → omitted. **Row "view" / "history"** — no designed
 *   detail/history surface → omitted.
 * - **Row `#KH-10824` codes** — the model has no customer code; the id chip is
 *   the honest `_id` suffix (same precedent as orders `#`+_id,
 *   orders-page.tsx:213).
 *
 * RBAC / SAFETY:
 * - Roles = server enum `UserRole { Admin='admin', Customer='customer' }`
 *   (models/User.ts:4-7); `PUT /:id/role` re-validates the value (userController.ts:22-25)
 *   and the server blocks demoting the LAST admin with **400** "Không thể hạ quyền
 *   admin cuối cùng của hệ thống" (userService.ts:82-87) → surfaced INLINE in the
 *   dialog (decision #6); the same guard is pre-applied client-side (legacy
 *   `isLastAdmin`, preserved).
 * - **Self-protection (lockout risk):** `PUT /:id/active` has NO server self-guard
 *   (userService.ts:173-179) and role changes on self would strand the session →
 *   this page disables role/active/delete on the SIGNED-IN admin's own row
 *   (`useAuth().user._id`). Live tests therefore never touch the admin account.
 * - **DELETE cascades** (userService.ts:94-148): reviews, wishlists, addresses,
 *   user coupons and game sessions of that user are deleted, product ratings are
 *   refreshed, ORDERS are RETAINED (documented `keep: true`,
 *   userDeletionPlan userService.ts:48-57) — stated verbatim in the confirm copy.
 *   Deleting the last admin = **400** (userService.ts:99-104) → inline in dialog.
 * - **409 → global toast ONLY** (apiClient.ts:32-33); role/active/delete catches
 *   skip it (decision #6).
 *
 * ROLE DIALOG = screen template (admin-users.html:189-201): title "Xác nhận
 * thay đổi vai trò", "Cảnh báo bảo mật hệ thống RBAC:" block, footer "Hủy bỏ" /
 * "Xác nhận nâng quyền". Omitted line "Hành động này sẽ được ghi vào Nhật ký kiểm
 * toán bảo mật (Audit Logs)." — the server has NO audit log → fabricated claim
 * (ledger); demotion uses the honest label "Xác nhận hạ quyền" (screen only
 * designed the promotion direction).
 * Destructive confirms (role dialog aside) follow overlays-spec TILE 02
 * (overlays-spec.html:44-70) → shadcn AlertDialog `role="alertdialog"`.
 */

export default function AdminUsersPage() {
  useDocumentTitle('Quản lý khách hàng')
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<User[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [adminCount, setAdminCount] = useState<number | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  /** Screen's role-change dialog (admin-users.html role confirm). */
  const [roleTarget, setRoleTarget] = useState<User | null>(null)
  const [roleChoice, setRoleChoice] = useState<UserRole>('customer')
  const [roleError, setRoleError] = useState('')
  const [roleSaving, setRoleSaving] = useState(false)
  /** Decision #7 delete confirm for `DELETE /api/users/:id`. */
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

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
    userApi
      .list({ page, limit: 10, search: debouncedSearch || undefined })
      .then((res) => {
        if (cancelled) return
        setUsers(res.data)
        setMeta(res.pagination)
        setAdminCount(res.meta?.adminCount)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [page, debouncedSearch])

  // The system must always keep at least one admin account (legacy, server-guarded too).
  const isLastAdmin = (user: User) => user.role === 'admin' && adminCount === 1
  /** Self-protection: never let the signed-in admin change their own row (ledger). */
  const isSelf = (user: User) => Boolean(currentUser && currentUser._id === user._id)

  const updateUser = (updated: User) => {
    setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u)))
  }

  /**
   * Re-pull the current page without touching local filters. A role change moves
   * the global `meta.adminCount` (userService.ts:67), which is only refreshed on
   * load — leaving it stale would mark the freshly promoted admin as the last
   * admin and wrongly block its own demotion (self-lock).
   */
  const refetch = () => {
    userApi
      .list({ page, limit: 10, search: debouncedSearch || undefined })
      .then((res) => {
        setUsers(res.data)
        setMeta(res.pagination)
        setAdminCount(res.meta?.adminCount)
      })
      .catch(() => {})
  }

  const openRoleDialog = (user: User) => {
    setRoleTarget(user)
    setRoleChoice(user.role === 'admin' ? 'customer' : 'admin')
    setRoleError('')
    setRoleSaving(false)
  }

  /** Real `PUT /api/users/:id/role` (routes/user.ts:11) — legacy payload preserved. */
  const confirmRoleChange = async () => {
    if (!roleTarget || roleSaving) return
    if (roleChoice === roleTarget.role) {
      setRoleTarget(null)
      return
    }
    setRoleSaving(true)
    setRoleError('')
    try {
      const updated = await userApi.updateRole(roleTarget._id, roleChoice)
      updateUser(updated)
      refetch() // refresh meta.adminCount so last-admin guards stay truthful
      toast.success('Cập nhật quyền thành công')
      setRoleTarget(null)
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.status === 409) {
        setRoleTarget(null) // global toast already shown (decision #6)
        return
      }
      // 400 last-admin / 403 → inline honest (decision #6).
      setRoleError(info.message)
    } finally {
      setRoleSaving(false)
    }
  }

  /** Real `PUT /api/users/:id/active` (routes/user.ts:12) — legacy toggle + copy preserved. */
  const toggleActive = async (user: User) => {
    try {
      const updated = await userApi.toggleActive(user._id)
      updateUser(updated)
      toast.success(updated.active ? 'Đã kích hoạt tài khoản' : 'Đã khóa tài khoản')
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.status === 409) return // global toast already shown (decision #6)
      toast.error(info.message)
    }
  }

  /** Real `DELETE /api/users/:id` (routes/user.ts:13); cascade copy = userDeletionPlan (ledger). */
  const handleDelete = async (id: string) => {
    setDeleting(true)
    setDeleteError('')
    try {
      await userApi.remove(id)
      toast.success('Xóa người dùng thành công')
      setDeleteTarget(null)
      userApi
        .list({ page, limit: 10, search: debouncedSearch || undefined })
        .then((res) => {
          setUsers(res.data)
          setMeta(res.pagination)
          setAdminCount(res.meta?.adminCount)
        })
        .catch(() => {})
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.status === 409) {
        setDeleteTarget(null) // global toast already shown (decision #6)
        return
      }
      setDeleteError(info.message)
    } finally {
      setDeleting(false)
    }
  }

  const resetFilters = () => setSearch('')

  const roleLabel = (role: UserRole) => (role === 'admin' ? 'Quản trị viên' : 'Khách hàng')
  const userIdOf = (u: User) => `#${u._id.slice(-8).toUpperCase()}` // honest _id chip (ledger)

  const firstItem = meta ? (meta.page - 1) * meta.limit + 1 : 0
  const lastItem = meta ? Math.min(meta.page * meta.limit, meta.total) : 0
  const hasSearch = debouncedSearch.trim() !== ''
  const promoting = roleTarget ? roleChoice === 'admin' && roleTarget.role === 'customer' : true

  return (
    <div className="space-y-6">
      {/* Header: breadcrumb + H1 + real account badge + description (screen copy verbatim). */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <nav className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label="Đường dẫn trang">
            <span>STORE 3D</span>
            <ChevronRight className="size-3" />
            <span className="text-foreground">Khách hàng</span>
          </nav>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Khách hàng</h1>
            <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
              {meta ? `${meta.total} tài khoản` : '…'}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản lý danh sách người dùng, phân quyền truy cập hệ thống và theo dõi hành vi mua sắm mô hình 3D.
          </p>
        </div>
        {/* Omitted: "Xuất Excel (.xlsx)" / "Xuất danh sách" / "Tùy chỉnh cột" / "Thêm người dùng mới" (ledger). */}
        <Button variant="outline" onClick={resetFilters} disabled={!search.trim()} className="min-h-11 shrink-0">
          <RotateCcw className="size-4" />
          Đặt lại bộ lọc
        </Button>
      </div>

      {/* KPI: 2 honest cards (real `pagination.total` + server `meta.adminCount`); activity/lock
          cards omitted (no aggregates — ledger). */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card/50 p-4 transition-colors hover:border-primary/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Tổng tài khoản</span>
            <span className="flex size-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
              <Users className="size-4" />
            </span>
          </div>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-primary">{meta ? meta.total : '…'}</span>
            <span className="text-xs text-muted-foreground">tài khoản</span>
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">Dữ liệu từ API máy chủ theo thời gian thực</p>
        </div>
        <div className="rounded-2xl border border-border bg-card/50 p-4 transition-colors hover:border-success/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Tài khoản Quản trị</span>
            <span className="flex size-8 items-center justify-center rounded-lg border border-success/30 bg-success/10 text-success">
              <ShieldCheck className="size-4" />
            </span>
          </div>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-success">
              {adminCount ?? '…'}
            </span>
            <span className="text-xs text-muted-foreground">người dùng quản trị</span>
          </p>
          {/* Server-true sub-line (userService.ts:82-87,99-104). */}
          <p className="mt-1 text-[10px] text-muted-foreground">Bảo vệ tối thiểu 1 Admin (Last-Admin)</p>
        </div>
      </section>

      {/* ==================== MAIN PANEL: server search + RBAC table ==================== */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card/50">
        {/* Search = REAL server filter `?search=` on fullname/email/phone (userService.ts:61, ledger). */}
        <div className="flex flex-col gap-2 border-b border-border bg-muted/30 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:min-w-[240px]">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên hoặc email..."
              className="pl-9"
            />
          </div>
          <p className="text-[10px] text-muted-foreground lg:text-right">
            Tìm theo tên, email hoặc số điện thoại (máy chủ)
          </p>
          {/* Omitted: role select / status select / sort select — no server params (ledger). */}
        </div>

        {loading ? (
          <Table>
            <TableHeader>
              <TableRow className="border-border">
                {['Khách hàng & ID', 'Email liên hệ', 'Số điện thoại', 'Vai trò hệ thống', 'Ngày đăng ký', 'Trạng thái', 'Thao tác'].map((h) => (
                  <TableHead key={h} className="text-muted-foreground whitespace-nowrap">{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i} className="border-border">
                  {Array.from({ length: 7 }).map((__, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-24 bg-muted" /></TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-muted">
              <SearchX className="size-7 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">Không có người dùng</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {hasSearch ? 'Thử thay đổi từ khóa tìm kiếm của bạn.' : 'Chưa có tài khoản nào trong hệ thống.'}
              </p>
            </div>
            {hasSearch && (
              <Button variant="outline" size="sm" onClick={resetFilters} className="mt-1 min-h-11">
                Xóa bộ lọc
              </Button>
            )}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border">
                <TableHead className="text-muted-foreground min-w-[190px]">Khách hàng &amp; ID</TableHead>
                <TableHead className="text-muted-foreground min-w-[190px]">Email liên hệ</TableHead>
                <TableHead className="text-muted-foreground min-w-[120px] whitespace-nowrap">Số điện thoại</TableHead>
                <TableHead className="text-muted-foreground min-w-[150px] whitespace-nowrap">Vai trò hệ thống</TableHead>
                {/* Omitted columns: "Số đơn" / "Tổng chi tiêu" — no aggregate endpoint (ledger). */}
                <TableHead className="text-muted-foreground whitespace-nowrap">Ngày đăng ký</TableHead>
                <TableHead className="text-muted-foreground whitespace-nowrap">Trạng thái</TableHead>
                <TableHead className="text-muted-foreground text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => {
                const self = isSelf(user)
                const lastAdmin = isLastAdmin(user)
                const locked = !user.active
                return (
                  <TableRow key={user._id} className={cn('border-border hover:bg-muted/40', locked && 'opacity-80 hover:opacity-100')}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarFallback>{user.fullname.charAt(0).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {user.fullname}
                            {self && <span className="ml-1.5 text-[10px] font-semibold text-primary">(bạn)</span>}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">{userIdOf(user)}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[200px]">
                      <span className="block truncate text-xs text-muted-foreground" title={user.email}>
                        {user.email}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs whitespace-nowrap text-muted-foreground">
                      {user.phone || '—'}
                    </TableCell>
                    <TableCell>
                      {/* Role change = screen's own dropdown trigger → confirm dialog (design row action). */}
                      <button
                        type="button"
                        onClick={() => openRoleDialog(user)}
                        disabled={self || lastAdmin}
                        aria-haspopup="dialog"
                        aria-label={`Thay đổi vai trò của ${user.fullname}`}
                        title={
                          self
                            ? 'Không thể thay đổi vai trò của chính bạn'
                            : lastAdmin
                              ? 'Không thể hạ quyền admin cuối cùng của hệ thống'
                              : 'Thay đổi vai trò'
                        }
                        className={cn(
                          'inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold transition-colors',
                          self || lastAdmin
                            ? 'cursor-not-allowed text-muted-foreground opacity-60'
                            : 'hover:border-primary/40 hover:bg-primary/10 hover:text-primary',
                        )}
                      >
                        <Badge variant={user.role === 'admin' ? 'default' : 'secondary'} className="font-semibold">
                          {roleLabel(user.role)}
                        </Badge>
                        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                      </button>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn(
                          'font-semibold',
                          user.active
                            ? 'border-success/40 bg-success/10 text-success'
                            : 'border-destructive/40 bg-destructive/10 text-destructive',
                        )}
                      >
                        {user.active ? 'Hoạt động' : 'Đã khóa'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => void toggleActive(user)}
                          disabled={self}
                          aria-label={user.active ? `Khóa tài khoản ${user.fullname}` : `Mở khóa tài khoản ${user.fullname}`}
                          title={
                            self
                              ? 'Không thể khóa tài khoản của chính bạn'
                              : user.active
                                ? 'Khóa tài khoản'
                                : 'Kích hoạt tài khoản'
                          }
                          className="size-11 text-muted-foreground hover:text-warning"
                        >
                          {user.active ? <Lock className="size-4" /> : <LockOpen className="size-4" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(user)}
                          disabled={self || lastAdmin}
                          aria-label={`Xóa người dùng ${user.fullname}`}
                          title={
                            self
                              ? 'Không thể xóa tài khoản của chính bạn'
                              : lastAdmin
                                ? 'Không thể xóa admin cuối cùng của hệ thống'
                                : 'Xóa người dùng'
                          }
                          className="size-11 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                        {/* Omitted: row "view" + "history" actions — no endpoints/surfaces (ledger). */}
                      </div>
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
              <span className="font-mono font-bold text-primary">{meta.total}</span> khách hàng
            </p>
            <Pagination meta={meta} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* ============ ROLE CHANGE DIALOG — screen template (admin-users.html:189-201); audit-log line
          omitted (no server audit log — ledger). role/focus trap/Escape = shadcn Dialog (role="dialog"). */}
      <Dialog
        open={roleTarget !== null}
        onOpenChange={(open) => {
          if (!open && !roleSaving) setRoleTarget(null)
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-start gap-3 text-left">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-warning/30 bg-warning/10 text-warning">
                <ShieldAlert className="size-5" />
              </span>
              <div>
                <DialogTitle className="leading-snug">Xác nhận thay đổi vai trò</DialogTitle>
                <p className="text-xs text-muted-foreground">
                  Thao tác phân quyền tài khoản quản trị hệ thống
                </p>
              </div>
            </div>
          </DialogHeader>

          {roleTarget && (
            <div className="space-y-3 text-xs">
              <p className="leading-relaxed text-foreground">
                Thay đổi vai trò của{' '}
                <span className="font-semibold text-primary">{roleTarget.fullname}</span>{' '}
                <span className="font-mono text-muted-foreground">({userIdOf(roleTarget)})</span> từ{' '}
                <span className="font-medium">{roleLabel(roleTarget.role)}</span> thành{' '}
                <span className="font-medium text-primary">
                  {roleChoice === 'admin' ? 'Quản trị viên (Admin)' : 'Khách hàng'}
                </span>?
              </p>

              {/* Server enum choice (models/User.ts:4-7) — the screen's per-row dropdown, moved in-dialog. */}
              <div className="grid gap-2">
                <span className="font-semibold text-foreground">Vai trò mới</span>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/40 p-1">
                  {([
                    { value: 'customer', label: 'Khách hàng' },
                    { value: 'admin', label: 'Quản trị viên' },
                  ] as const).map((opt) => {
                    const active = roleChoice === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => { setRoleChoice(opt.value); setRoleError('') }}
                        aria-pressed={active}
                        className={cn(
                          'inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors',
                          active
                            ? 'bg-primary/15 text-primary shadow-sm'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-warning/30 bg-warning/10 p-3">
                <p className="flex items-center gap-1.5 font-bold text-warning">
                  <TriangleAlert className="size-3.5" />
                  Cảnh báo bảo mật hệ thống RBAC:
                </p>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  {promoting
                    ? 'Người dùng này sẽ có toàn quyền truy cập quản trị hệ thống xưởng in 3D, danh mục đơn hàng và cấu hình nhạy cảm. Hệ thống luôn duy trì cơ chế bảo vệ Admin cuối cùng (Last-Admin Protection).'
                    : 'Người dùng này sẽ mất toàn quyền truy cập quản trị hệ thống xưởng in 3D và chỉ còn các quyền khách hàng tiêu chuẩn. Hệ thống luôn duy trì cơ chế bảo vệ Admin cuối cùng (Last-Admin Protection).'}
                </p>
              </div>
              {/* Omitted: "Hành động này sẽ được ghi vào Nhật ký kiểm toán bảo mật (Audit Logs)." —
                  the server has NO audit log (fabricated claim, ledger). */}

              {roleError && (
                <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] font-medium text-destructive">
                  {roleError}
                </p>
              )}
            </div>
          )}

          <DialogFooter className="border-t border-border/60 pt-3">
            <Button variant="outline" onClick={() => setRoleTarget(null)} disabled={roleSaving} className="min-h-11">
              Hủy bỏ
            </Button>
            <Button
              onClick={() => void confirmRoleChange()}
              disabled={roleSaving || !roleTarget || roleChoice === roleTarget.role}
              className="min-h-11"
            >
              {roleSaving
                ? 'Đang lưu...'
                : promoting
                  ? 'Xác nhận nâng quyền'
                  : 'Xác nhận hạ quyền'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ DELETE CONFIRM — decision #7 minimal confirm (overlays-spec TILE 02 header/
          description/footer shape, overlays-spec.html:44-70) → shadcn AlertDialog role="alertdialog".
          Cascade copy = real `userDeletionPlan` (userService.ts:48-57,94-148). */}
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
                Xóa người dùng <span className="font-black text-primary">{deleteTarget?.fullname ?? ''}</span>?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs leading-relaxed">
                Tài khoản sẽ bị xóa vĩnh viễn. Đánh giá, danh sách yêu thích, địa chỉ, mã giảm giá và phiên
                minigame của người dùng này sẽ bị xóa theo; các đơn hàng đã ghi vẫn được lưu lại.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          {deleteError && (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] font-medium text-destructive">
              {deleteError}
            </p>
          )}
          <AlertDialogFooter className="mt-2 border-t border-border/60 pt-3">
            <AlertDialogCancel disabled={deleting} className="min-h-11">Giữ tài khoản</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
              onClick={(e) => {
                // Keep the dialog open for inline errors; it closes on success only (decision #6).
                e.preventDefault()
                if (deleting) return
                if (deleteTarget) void handleDelete(deleteTarget._id)
              }}
            >
              <Trash2 className="size-4" />
              {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
