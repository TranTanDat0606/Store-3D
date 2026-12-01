import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { settingsApi, type PublicSettings } from '@/services'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { getApiErrorInfo } from '@/lib/apiError'

/**
 * PLAN 6 T8 — Settings Admin Page (minimal implementation per decision #1),
 * restyled to Figma `36:31094 — 3D RUBY — Cài đặt`.
 *
 * SERVER CONTRACT (cited):
 * - GET `/api/settings/public` — only configured keys returned (empty object if unset).
 * - PUT `/api/settings` — admin write validated by `updateSettingsSchema`
 *   (validators/settings.ts:14-26):
 *   hotline, supportHours, email, address, socialLinks { facebook, zalo, instagram }.
 *   Each string trimmed & max 200 chars. Unknown keys stripped.
 * - Whole-subdoc rule (§7): when updating socialLinks, the whole subdocument is saved.
 *
 * The frame's store-profile fields (Tên cửa hàng, Ngôn ngữ, Đơn vị tiền tệ, Múi giờ,
 * Mô tả cửa hàng), its tab strip, and its right-rail account/session/visibility
 * toggles have no backing endpoint or field, so they are omitted rather than
 * shipped as dead controls (the right rail keeps honest, real links instead).
 */
function emptyForm(): PublicSettings {
  return {
    hotline: '',
    supportHours: '',
    email: '',
    address: '',
    socialLinks: { facebook: '', zalo: '', instagram: '' },
  }
}

function normalize(data: PublicSettings): PublicSettings {
  return {
    hotline: data.hotline ?? '',
    supportHours: data.supportHours ?? '',
    email: data.email ?? '',
    address: data.address ?? '',
    socialLinks: {
      facebook: data.socialLinks?.facebook ?? '',
      zalo: data.socialLinks?.zalo ?? '',
      instagram: data.socialLinks?.instagram ?? '',
    },
  }
}

export default function AdminSettingsPage() {
  useDocumentTitle('Cài đặt')
  const { user } = useAuth()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<PublicSettings>(emptyForm)
  const [saved, setSaved] = useState<PublicSettings>(emptyForm)
  const [errorMsg, setErrorMsg] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    setLoading(true)
    setErrorMsg('')
    settingsApi
      .getPublic()
      .then((data) => {
        const next = normalize(data)
        setForm(next)
        setSaved(next)
      })
      .catch((err) => {
        const { message } = getApiErrorInfo(err)
        setErrorMsg(message || 'Không thể tải cấu hình hệ thống')
      })
      .finally(() => setLoading(false))
  }, [reloadKey])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrorMsg('')

    try {
      // Build clean payload per server Zod schema (trim empty strings to undefined)
      const payload: Partial<PublicSettings> = {}
      if (form.hotline?.trim()) payload.hotline = form.hotline.trim()
      if (form.supportHours?.trim()) payload.supportHours = form.supportHours.trim()
      if (form.email?.trim()) payload.email = form.email.trim()
      if (form.address?.trim()) payload.address = form.address.trim()

      const fb = form.socialLinks?.facebook?.trim()
      const zalo = form.socialLinks?.zalo?.trim()
      const insta = form.socialLinks?.instagram?.trim()

      if (fb || zalo || insta) {
        payload.socialLinks = {
          facebook: fb || undefined,
          zalo: zalo || undefined,
          instagram: insta || undefined,
        }
      }

      await settingsApi.adminUpdate(payload)
      toast.success('Lưu cài đặt hệ thống thành công')
      setSaved(normalize({ ...form }))
    } catch (err) {
      const { message } = getApiErrorInfo(err)
      setErrorMsg(message || 'Lưu cài đặt thất bại')
      toast.error(message || 'Lưu cài đặt thất bại')
    } finally {
      setSaving(false)
    }
  }

  /** Cancel = discard unsaved edits, back to the last loaded/saved values (no request). */
  const handleReset = () => {
    setForm(saved)
    setErrorMsg('')
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-9 w-64 rounded bg-[#E5E7EB]" />
          <Skeleton className="mt-2 h-4 w-96 rounded bg-[#E5E7EB]" />
        </div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <Skeleton className="h-[360px] rounded-xl bg-[#E5E7EB]" />
            <Skeleton className="h-[280px] rounded-xl bg-[#E5E7EB]" />
          </div>
          <div className="space-y-5">
            <Skeleton className="h-[220px] rounded-xl bg-[#E5E7EB]" />
            <Skeleton className="h-[180px] rounded-xl bg-[#E5E7EB]" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-4">
      {/* ==================== PAGE HEADER ==================== */}
      <div>
        <h1 className="text-[26px] leading-tight font-bold tracking-tight text-[#111827] lg:text-[30px]">
          Cài đặt cửa hàng
        </h1>
        <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">
          Quản lý thông tin liên hệ và kênh truyền thông hiển thị trên cửa hàng.
        </p>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* ==================== MAIN COLUMN ==================== */}
          <div className="space-y-5">
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
              <h2 className="text-[17px] leading-6 font-bold text-[#111827]">Thông tin cửa hàng</h2>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="setting-hotline" className="text-[12px] font-medium text-[#4B5563]">
                    Hotline hỗ trợ
                  </Label>
                  <Input
                    id="setting-hotline"
                    value={form.hotline || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, hotline: e.target.value }))}
                    placeholder="VD: 0988 123 456"
                    maxLength={200}
                    className="h-10 border-[#E5E7EB] text-[13px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="setting-hours" className="text-[12px] font-medium text-[#4B5563]">
                    Giờ làm việc
                  </Label>
                  <Input
                    id="setting-hours"
                    value={form.supportHours || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, supportHours: e.target.value }))}
                    placeholder="VD: 08:00 - 21:00 (Thứ 2 - Chủ Nhật)"
                    maxLength={200}
                    className="h-10 border-[#E5E7EB] text-[13px]"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="setting-email" className="text-[12px] font-medium text-[#4B5563]">
                    Email hỗ trợ
                  </Label>
                  <Input
                    id="setting-email"
                    type="email"
                    value={form.email || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="VD: contact@3druby.vn"
                    maxLength={200}
                    className="h-10 border-[#E5E7EB] text-[13px]"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="setting-address" className="text-[12px] font-medium text-[#4B5563]">
                    Địa chỉ văn phòng / Xưởng
                  </Label>
                  <Input
                    id="setting-address"
                    value={form.address || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                    placeholder="VD: Khu Công Nghệ Cao, TP. Thủ Đức, TP. Hồ Chí Minh"
                    maxLength={200}
                    className="h-10 border-[#E5E7EB] text-[13px]"
                  />
                  <p className="text-[11px] leading-4 text-[#6B7280]">
                    Hiển thị tại Footer và trang Liên hệ của cửa hàng.
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
              <h2 className="text-[17px] leading-6 font-bold text-[#111827]">Mạng xã hội &amp; kênh kết nối</h2>
              <p className="mt-1 text-[12px] leading-4 text-[#6B7280]">
                Liên kết các kênh cộng đồng và nhắn tin trực tiếp với khách hàng.
              </p>

              <div className="mt-5 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="setting-fb" className="text-[12px] font-medium text-[#4B5563]">
                    Facebook Fanpage / Group URL
                  </Label>
                  <Input
                    id="setting-fb"
                    value={form.socialLinks?.facebook || ''}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        socialLinks: { ...prev.socialLinks, facebook: e.target.value },
                      }))
                    }
                    placeholder="VD: https://facebook.com/3druby.official"
                    maxLength={200}
                    className="h-10 border-[#E5E7EB] text-[13px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="setting-zalo" className="text-[12px] font-medium text-[#4B5563]">
                    Zalo OA / Hotline Zalo
                  </Label>
                  <Input
                    id="setting-zalo"
                    value={form.socialLinks?.zalo || ''}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        socialLinks: { ...prev.socialLinks, zalo: e.target.value },
                      }))
                    }
                    placeholder="VD: https://zalo.me/0988123456"
                    maxLength={200}
                    className="h-10 border-[#E5E7EB] text-[13px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="setting-insta" className="text-[12px] font-medium text-[#4B5563]">
                    Instagram Showcase URL
                  </Label>
                  <Input
                    id="setting-insta"
                    value={form.socialLinks?.instagram || ''}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        socialLinks: { ...prev.socialLinks, instagram: e.target.value },
                      }))
                    }
                    placeholder="VD: https://instagram.com/3druby_gallery"
                    maxLength={200}
                    className="h-10 border-[#E5E7EB] text-[13px]"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* ==================== RIGHT RAIL ==================== */}
          <div className="space-y-5">
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
              <h2 className="text-[15px] leading-6 font-bold text-[#111827]">Tài khoản quản trị</h2>

              <p className="mt-4 text-[12px] text-[#6B7280]">Quản trị viên</p>
              <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-[#DCFCE7] px-2 py-1 text-[11px] font-semibold text-[#15803D]">
                <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                {user?.role === 'admin' ? 'Quyền quản trị' : 'Quyền hạn chế'}
              </span>

              <p className="mt-4 text-[12px] font-medium text-[#4B5563]">Email quản trị</p>
              <p className="mt-1.5 truncate rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-[13px] text-[#111827]">
                {user?.email ?? '—'}
              </p>

              <Link
                to="/tai-khoan/mat-khau"
                className="mt-3 flex h-10 w-full items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[12px] font-semibold text-[#111827] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
              >
                Đổi mật khẩu
              </Link>
            </section>

            <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
              <h2 className="text-[15px] leading-6 font-bold text-[#111827]">Hiển thị cửa hàng</h2>
              <p className="mt-3 text-[12px] leading-5 text-[#6B7280]">
                Thông tin liên hệ và kênh mạng xã hội được dùng tại Footer và trang Liên hệ.
              </p>
              <div className="mt-4 space-y-2">
                <Link
                  to="/"
                  className="flex h-10 w-full items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[12px] font-semibold text-[#111827] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
                >
                  Xem trang chủ
                </Link>
                <Link
                  to="/lien-he"
                  className="flex h-10 w-full items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[12px] font-semibold text-[#111827] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
                >
                  Xem trang Liên hệ
                </Link>
              </div>
            </section>
          </div>
        </div>

        {/* ==================== ACTIONS (Figma footer) ==================== */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            disabled={saving}
            className="min-h-10 gap-2 rounded-lg bg-[#DC2626] px-5 text-[13px] font-semibold text-white hover:bg-[#B91C1C]"
          >
            {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {saving ? 'Đang lưu...' : 'Lưu cài đặt'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            disabled={saving}
            className="min-h-10 rounded-lg border-[#E5E7EB] bg-white px-5 text-[13px] font-semibold text-[#111827] hover:border-[#DC2626] hover:text-[#DC2626]"
          >
            Hủy thay đổi
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setReloadKey((k) => k + 1)}
            disabled={saving}
            className="min-h-10 rounded-lg text-[12px] font-medium text-[#6B7280] hover:bg-[#F9FAFB] hover:text-[#111827]"
          >
            Tải lại
          </Button>
        </div>
      </form>
    </div>
  )
}
