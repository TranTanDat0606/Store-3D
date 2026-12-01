import { useEffect, useState } from 'react'
import {
  CalendarDays,
  ChevronDown,
  Lock,
  LockOpen,
  Mail,
  Phone,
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
import { Skeleton } from '@/components/ui/skeleton'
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
 * Admin customer list rebuilt to the Figma frame `47:30718 — 3D RUBY — Khách hàng`.
 *
 * Layout: page header, three KPI cards, a search bar, the customer table and a
 * right-hand detail column (selected account + admin actions).
 *
 * Data honesty: `GET /api/users` (routes/user.ts:7-13) exposes only
 * page/limit/sort/search over the full user collection plus `meta.adminCount`.
 * The Figma screen's per-customer "Số đơn / Chi tiêu / Đơn gần nhất" columns and
 * the order-history card need a per-user order aggregate that does not exist in
 * the API, so they are omitted rather than fabricated. The third KPI card uses
 * the real admin-account share instead of "Khách có nhiều đơn trong kỳ".
 *
 * Functionality preserved: server-side search, role change dialog (last-admin
 * guard), active lock/unlock toggle, delete confirm with cascade copy, and the
 * signed-in admin's self-protection.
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
  /** Right-hand detail column selection (Figma's selected-row card). */
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [roleTarget, setRoleTarget] = useState<User | null>(null)
  const [roleChoice, setRoleChoice] = useState<UserRole>('customer')
  const [roleError, setRoleError] = useState('')
  const [roleSaving, setRoleSaving] = useState(false)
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

  // Keep the detail column pointing at a visible row.
  const selected = users.find((u) => u._id === selectedId) ?? users[0] ?? null

  const isLastAdmin = (user: User) => user.role === 'admin' && adminCount === 1
  const isSelf = (user: User) => Boolean(currentUser && currentUser._id === user._id)

  const updateUser = (updated: User) => {
    setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u)))
  }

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
      refetch()
      toast.success('Cập nhật quyền thành công')
      setRoleTarget(null)
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.status === 409) {
        setRoleTarget(null)
        return
      }
      setRoleError(info.message)
    } finally {
      setRoleSaving(false)
    }
  }

  const toggleActive = async (user: User) => {
    try {
      const updated = await userApi.toggleActive(user._id)
      updateUser(updated)
      toast.success(updated.active ? 'Đã kích hoạt tài khoản' : 'Đã khóa tài khoản')
    } catch (err) {
      const info = getApiErrorInfo(err)
      if (info.status === 409) return
      toast.error(info.message)
    }
  }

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
        setDeleteTarget(null)
        return
      }
      setDeleteError(info.message)
    } finally {
      setDeleting(false)
    }
  }

  const resetFilters = () => setSearch('')

  const roleLabel = (role: UserRole) => (role === 'admin' ? 'Quản trị viên' : 'Khách hàng')
  const userIdOf = (u: User) => `#${u._id.slice(-8).toUpperCase()}`

  const firstItem = meta ? (meta.page - 1) * meta.limit + 1 : 0
  const lastItem = meta ? Math.min(meta.page * meta.limit, meta.total) : 0
  const hasSearch = debouncedSearch.trim() !== ''
  const promoting = roleTarget ? roleChoice === 'admin' && roleTarget.role === 'customer' : true
  const adminShare =
    meta && meta.total > 0 && adminCount !== undefined
      ? ((adminCount / meta.total) * 100).toFixed(1)
      : '0.0'

  return (
    <div className="space-y-6">
      {/* ==================== PAGE HEADER ==================== */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-[#111827] lg:text-[30px]">
            Quản lý khách hàng
          </h1>
          <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">
            Tra cứu khách hàng, tài khoản và tình trạng truy cập hệ thống.
          </p>
        </div>
        {/* No customer-export endpoint exists (the only export is the orders workbook) → omitted. */}
        <Button
          variant="outline"
          onClick={resetFilters}
          disabled={!search.trim()}
          className="min-h-10 shrink-0 border-[#E5E7EB] bg-white text-[13px] font-semibold text-[#111827] hover:border-[#DC2626] hover:text-[#DC2626]"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Đặt lại bộ lọc
        </Button>
      </div>

      {/* ==================== KPI CARDS ==================== */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {loading && !meta ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[136px] rounded-xl bg-[#E5E7EB]" />
          ))
        ) : (
          <>
            <KpiCard
              label="Tổng khách hàng"
              value={(meta?.total ?? 0).toLocaleString('vi-VN')}
              note="Tài khoản đã đăng ký trên hệ thống"
              icon={Users}
            />
            <KpiCard
              label="Tài khoản quản trị"
              value={(adminCount ?? 0).toLocaleString('vi-VN')}
              note="Bảo vệ tối thiểu 1 Admin (Last-Admin)"
              icon={ShieldCheck}
            />
            <KpiCard
              label="Tỷ lệ quản trị"
              value={`${adminShare}%`}
              note={`${adminCount ?? 0} / ${meta?.total ?? 0} tài khoản`}
              icon={Users}
            />
          </>
        )}
      </section>

      {/* ==================== MAIN LAYOUT: table + detail column ==================== */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
          {/* Real server search (fullname / email / phone). */}
          <div className="flex flex-col gap-2.5 border-b border-[#E5E7EB] bg-[#FAFAFB] p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên, email hoặc số điện thoại..."
                aria-label="Tìm khách hàng"
                className="h-10 rounded-lg border-[#E5E7EB] bg-white pl-9 text-[13px] shadow-none"
              />
            </div>
            <p className="text-[11px] text-gray-400 lg:text-right">
              Tìm theo tên, email hoặc số điện thoại (máy chủ)
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-5 py-3.5 lg:px-6">
            <h2 className="text-[15px] font-bold text-[#111827]">
              Danh sách khách hàng ({meta?.total ?? 0})
            </h2>
            <span className="text-[11px] text-gray-400">Sắp xếp: Mới nhất trước</span>
          </div>

          {loading ? (
            <div className="divide-y divide-[#F1F2F4]">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-4 lg:px-6">
                  <Skeleton className="size-9 shrink-0 rounded-full bg-[#E5E7EB]" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-40 bg-[#E5E7EB]" />
                    <Skeleton className="h-3 w-28 bg-[#E5E7EB]" />
                  </div>
                  <Skeleton className="hidden h-5 w-20 rounded bg-[#E5E7EB] sm:block" />
                </div>
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-20 text-center">
              <div className="flex size-14 items-center justify-center rounded-lg bg-[#F3F4F6]">
                <SearchX className="size-7 text-gray-400" aria-hidden="true" />
              </div>
              <div>
                <p className="font-semibold text-[#111827]">Không có người dùng</p>
                <p className="mt-1 text-sm text-gray-500">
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] table-fixed text-left text-[13px]">
                <thead>
                  <tr className="bg-[#F9FAFB] text-[10px] font-semibold tracking-[0.1em] text-gray-500 uppercase">
                    <th scope="col" className="w-[30%] py-3 pr-4 pl-5 font-semibold lg:pl-6">Khách hàng</th>
                    <th scope="col" className="w-[17%] px-3 py-3 font-semibold whitespace-nowrap">Số điện thoại</th>
                    <th scope="col" className="w-[15%] px-3 py-3 font-semibold whitespace-nowrap">Vai trò</th>
                    <th scope="col" className="w-[14%] px-3 py-3 font-semibold whitespace-nowrap">Ngày đăng ký</th>
                    <th scope="col" className="w-[12%] px-3 py-3 font-semibold whitespace-nowrap">Trạng thái</th>
                    <th scope="col" className="w-[12%] py-3 pr-5 pl-4 text-right font-semibold whitespace-nowrap lg:pr-6">Tác vụ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F2F4]">
                  {users.map((user) => {
                    const self = isSelf(user)
                    const lastAdmin = isLastAdmin(user)
                    const locked = !user.active
                    const active = selected?._id === user._id
                    return (
                      <tr
                        key={user._id}
                        onClick={() => setSelectedId(user._id)}
                        className={cn(
                          'cursor-pointer transition-colors',
                          active ? 'bg-[#FEF2F2]' : 'hover:bg-[#FAFAFA]',
                          locked && 'opacity-80',
                        )}
                      >
                        <td className="py-3.5 pr-4 pl-5 lg:pl-6">
                          <div className="flex items-center gap-3">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F3F4F6] text-[12px] font-bold text-gray-600">
                              {user.fullname.charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#111827]">
                                {user.fullname}
                                {self && <span className="ml-1.5 text-[10px] font-semibold text-primary">(bạn)</span>}
                              </p>
                              <p className="truncate text-[11px] text-gray-400" title={user.email}>
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap text-gray-600 tabular-nums">
                          {user.phone || '—'}
                        </td>
                        <td className="px-3 py-3.5">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); openRoleDialog(user) }}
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
                              'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors',
                              user.role === 'admin'
                                ? 'bg-primary/10 text-primary'
                                : 'bg-[#F3F4F6] text-gray-600',
                              (self || lastAdmin)
                                ? 'cursor-not-allowed opacity-60'
                                : 'hover:ring-1 hover:ring-primary/40',
                            )}
                          >
                            {roleLabel(user.role)}
                            <ChevronDown className="size-3 shrink-0" aria-hidden="true" />
                          </button>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap text-gray-500 tabular-nums">
                          {formatDate(user.createdAt)}
                        </td>
                        <td className="px-3 py-3.5">
                          <span
                            className={cn(
                              'inline-flex rounded px-2 py-1 text-[11px] font-semibold whitespace-nowrap',
                              user.active
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]',
                            )}
                          >
                            {user.active ? 'Hoạt động' : 'Đã khóa'}
                          </span>
                        </td>
                        <td className="py-3.5 pr-5 pl-4 text-right lg:pr-6">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); void toggleActive(user) }}
                              disabled={self}
                              aria-label={user.active ? `Khóa tài khoản ${user.fullname}` : `Mở khóa tài khoản ${user.fullname}`}
                              title={
                                self
                                  ? 'Không thể khóa tài khoản của chính bạn'
                                  : user.active
                                    ? 'Khóa tài khoản'
                                    : 'Kích hoạt tài khoản'
                              }
                              className="inline-flex size-9 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-[#F3F4F6] hover:text-[#B45309] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {user.active ? <Lock className="size-4" /> : <LockOpen className="size-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setDeleteTarget(user) }}
                              disabled={self || lastAdmin}
                              aria-label={`Xóa người dùng ${user.fullname}`}
                              title={
                                self
                                  ? 'Không thể xóa tài khoản của chính bạn'
                                  : lastAdmin
                                    ? 'Không thể xóa admin cuối cùng của hệ thống'
                                    : 'Xóa người dùng'
                              }
                              className="inline-flex size-9 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {meta && meta.total > 0 && (
            <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E5E7EB] px-5 py-4 sm:flex-row lg:px-6">
              <p className="text-[12px] text-gray-500">
                Hiển thị {firstItem}–{lastItem} trên {meta.total} khách hàng
              </p>
              <Pagination meta={meta} onPageChange={setPage} />
            </div>
          )}
        </div>

        {/* ==================== DETAIL COLUMN ==================== */}
        <aside className="flex flex-col gap-5">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            {!selected ? (
              <p className="py-6 text-center text-[13px] text-gray-500">Chọn một khách hàng để xem chi tiết.</p>
            ) : (
              <>
                <h2 className="text-[16px] font-bold text-[#111827]">{selected.fullname}</h2>
                <span
                  className={cn(
                    'mt-2 inline-flex rounded px-2 py-1 text-[11px] font-semibold',
                    selected.active ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEE2E2] text-[#B91C1C]',
                  )}
                >
                  {selected.active ? 'Đang hoạt động' : 'Đã khóa'}
                </span>

                <dl className="mt-4 space-y-2.5 text-[12px]">
                  <div className="flex items-start gap-2 text-gray-600">
                    <Mail className="mt-0.5 size-3.5 shrink-0 text-gray-400" aria-hidden="true" />
                    <dd className="break-all">{selected.email}</dd>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <Phone className="size-3.5 shrink-0 text-gray-400" aria-hidden="true" />
                    <dd className="tabular-nums">{selected.phone || 'Chưa cập nhật'}</dd>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <CalendarDays className="size-3.5 shrink-0 text-gray-400" aria-hidden="true" />
                    <dd>Tham gia {formatDate(selected.createdAt)}</dd>
                  </div>
                </dl>

                <dl className="mt-4 space-y-2.5 border-t border-[#E5E7EB] pt-4 text-[12px]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-gray-500">Vai trò</dt>
                    <dd className="font-semibold text-[#111827]">{roleLabel(selected.role)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-gray-500">Mã tài khoản</dt>
                    <dd className="font-mono text-[11px] font-semibold text-gray-600">{userIdOf(selected)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-gray-500">Trạng thái</dt>
                    <dd className="font-semibold text-[#111827]">{selected.active ? 'Hoạt động' : 'Đã khóa'}</dd>
                  </div>
                </dl>

                <p className="mt-4 border-t border-[#E5E7EB] pt-3 text-[11px] leading-relaxed text-gray-400">
                  Số đơn và chi tiêu theo từng khách hàng chưa có trong API quản trị.
                </p>
              </>
            )}
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="text-[15px] font-bold text-[#111827]">Thao tác quản trị</h2>
            {!selected ? (
              <p className="mt-3 text-[12px] text-gray-500">Chưa chọn khách hàng.</p>
            ) : (
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  variant="outline"
                  onClick={() => openRoleDialog(selected)}
                  disabled={isSelf(selected) || isLastAdmin(selected)}
                  className="min-h-10 justify-start border-[#E5E7EB] bg-white text-[12px] font-semibold text-[#111827] hover:border-primary hover:text-primary"
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  Đổi vai trò
                </Button>
                <Button
                  variant="outline"
                  onClick={() => void toggleActive(selected)}
                  disabled={isSelf(selected)}
                  className="min-h-10 justify-start border-[#E5E7EB] bg-white text-[12px] font-semibold text-[#111827] hover:border-primary hover:text-primary"
                >
                  {selected.active ? <Lock className="size-4" aria-hidden="true" /> : <LockOpen className="size-4" aria-hidden="true" />}
                  {selected.active ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setDeleteTarget(selected)}
                  disabled={isSelf(selected) || isLastAdmin(selected)}
                  className="min-h-10 justify-start border-[#E5E7EB] bg-white text-[12px] font-semibold text-[#B91C1C] hover:border-[#B91C1C] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Xóa người dùng
                </Button>
                {(isSelf(selected) || isLastAdmin(selected)) && (
                  <p className="text-[11px] leading-relaxed text-gray-400">
                    {isSelf(selected)
                      ? 'Không thể thay đổi tài khoản đang đăng nhập.'
                      : 'Không thể hạ quyền hoặc xóa admin cuối cùng của hệ thống.'}
                  </p>
                )}
              </div>
            )}
          </div>
        </aside>
      </section>

      {/* ============ ROLE CHANGE DIALOG ============ */}
      <Dialog
        open={roleTarget !== null}
        onOpenChange={(open) => {
          if (!open && !roleSaving) setRoleTarget(null)
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-start gap-3 text-left">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]">
                <ShieldAlert className="size-5" />
              </span>
              <div>
                <DialogTitle className="leading-snug">Xác nhận thay đổi vai trò</DialogTitle>
                <p className="text-xs text-gray-500">
                  Thao tác phân quyền tài khoản quản trị hệ thống
                </p>
              </div>
            </div>
          </DialogHeader>

          {roleTarget && (
            <div className="space-y-3 text-xs">
              <p className="leading-relaxed text-[#111827]">
                Thay đổi vai trò của{' '}
                <span className="font-semibold text-primary">{roleTarget.fullname}</span>{' '}
                <span className="font-mono text-gray-500">({userIdOf(roleTarget)})</span> từ{' '}
                <span className="font-medium">{roleLabel(roleTarget.role)}</span> thành{' '}
                <span className="font-medium text-primary">
                  {roleChoice === 'admin' ? 'Quản trị viên (Admin)' : 'Khách hàng'}
                </span>?
              </p>

              <div className="grid gap-2">
                <span className="font-semibold text-[#111827]">Vai trò mới</span>
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F9FAFB] p-1">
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
                            ? 'bg-white text-primary shadow-sm ring-1 ring-[#E5E7EB]'
                            : 'text-gray-500 hover:text-[#111827]',
                        )}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="rounded-lg bg-[#FEF3C7] p-3">
                <p className="flex items-center gap-1.5 font-bold text-[#B45309]">
                  <TriangleAlert className="size-3.5" />
                  Cảnh báo bảo mật hệ thống RBAC:
                </p>
                <p className="mt-1 leading-relaxed text-gray-600">
                  {promoting
                    ? 'Người dùng này sẽ có toàn quyền truy cập quản trị hệ thống xưởng in 3D, danh mục đơn hàng và cấu hình nhạy cảm. Hệ thống luôn duy trì cơ chế bảo vệ Admin cuối cùng (Last-Admin Protection).'
                    : 'Người dùng này sẽ mất toàn quyền truy cập quản trị hệ thống xưởng in 3D và chỉ còn các quyền khách hàng tiêu chuẩn. Hệ thống luôn duy trì cơ chế bảo vệ Admin cuối cùng (Last-Admin Protection).'}
                </p>
              </div>

              {roleError && (
                <p role="alert" className="rounded-lg bg-[#FEE2E2] px-3 py-2 text-[11px] font-medium text-[#B91C1C]">
                  {roleError}
                </p>
              )}
            </div>
          )}

          <DialogFooter className="border-t border-[#E5E7EB] pt-3">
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

      {/* ============ DELETE CONFIRM ============ */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null)
            setDeleteError('')
          }
        }}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader className="flex-row items-start gap-3.5 text-left">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#B91C1C]">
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
            <p role="alert" className="rounded-lg bg-[#FEE2E2] px-3 py-2 text-[11px] font-medium text-[#B91C1C]">
              {deleteError}
            </p>
          )}
          <AlertDialogFooter className="mt-2 border-t border-[#E5E7EB] pt-3">
            <AlertDialogCancel disabled={deleting} className="min-h-11">Giữ tài khoản</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="min-h-11 bg-destructive text-white hover:bg-destructive/90 disabled:opacity-50"
              onClick={(e) => {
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

function KpiCard({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string
  value: string
  note: string
  icon: typeof Users
}) {
  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 transition-colors hover:border-[#D1D5DB] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[12px] leading-5 font-medium text-[#6B7280]">{label}</span>
        <Icon className="size-[18px] shrink-0 text-[#DC2626]" aria-hidden="true" />
      </div>
      <p className="mt-3 text-[21px] leading-none font-bold tracking-tight text-[#111827] tabular-nums sm:text-[26px]">
        {value}
      </p>
      <p className="mt-4 truncate border-t border-[#E5E7EB] pt-3 text-[11px] leading-4 text-[#6B7280]">{note}</p>
    </div>
  )
}
