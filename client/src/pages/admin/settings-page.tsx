import { useEffect, useState } from 'react'
import { Building2, Globe, Loader2, Save, Sparkles } from 'lucide-react'
import { settingsApi, type PublicSettings } from '@/services'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { getApiErrorInfo } from '@/lib/apiError'

/**
 * PLAN 6 T8 — Settings Admin Page (minimal implementation per decision #1).
 *
 * SERVER CONTRACT (cited):
 * - GET `/api/settings/public` — only configured keys returned (empty object if unset).
 * - PUT `/api/settings` — admin write validated by `updateSettingsSchema`
 *   (validators/settings.ts:14-26):
 *   hotline, supportHours, email, address, socialLinks { facebook, zalo, instagram }.
 *   Each string trimmed & max 200 chars. Unknown keys stripped.
 * - Whole-subdoc rule (§7): when updating socialLinks, the whole subdocument is saved.
 */
export default function AdminSettingsPage() {
  useDocumentTitle('Cài đặt')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<PublicSettings>({
    hotline: '',
    supportHours: '',
    email: '',
    address: '',
    socialLinks: {
      facebook: '',
      zalo: '',
      instagram: '',
    },
  })
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    setLoading(true)
    settingsApi
      .getPublic()
      .then((data) => {
        setForm({
          hotline: data.hotline ?? '',
          supportHours: data.supportHours ?? '',
          email: data.email ?? '',
          address: data.address ?? '',
          socialLinks: {
            facebook: data.socialLinks?.facebook ?? '',
            zalo: data.socialLinks?.zalo ?? '',
            instagram: data.socialLinks?.instagram ?? '',
          },
        })
      })
      .catch((err) => {
        const { message } = getApiErrorInfo(err)
        setErrorMsg(message || 'Không thể tải cấu hình hệ thống')
      })
      .finally(() => setLoading(false))
  }, [])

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
    } catch (err) {
      const { message } = getApiErrorInfo(err)
      setErrorMsg(message || 'Lưu cài đặt thất bại')
      toast.error(message || 'Lưu cài đặt thất bại')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-2 h-4 w-96" />
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Cài đặt hệ thống</h1>
          <p className="text-sm text-muted-foreground">
            Quản lý thông tin liên hệ và kênh truyền thông hiển thị tại Footer và trang Liên hệ.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <Sparkles className="size-3.5" />
            Đồng bộ thời gian thực
          </span>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          {/* Section 1: Business info */}
          <Card className="border-border bg-card/60 backdrop-blur-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2">
                <Building2 className="size-5 text-primary" />
                <CardTitle className="text-base font-semibold">Thông tin liên hệ & Vận hành</CardTitle>
              </div>
              <CardDescription>
                Hiển thị tại Header, Footer và mục liên hệ khẩn cấp của Storefront.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="setting-hotline">Hotline hỗ trợ</Label>
                <Input
                  id="setting-hotline"
                  value={form.hotline || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, hotline: e.target.value }))}
                  placeholder="VD: 0988 123 456"
                  maxLength={200}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="setting-hours">Giờ làm việc</Label>
                <Input
                  id="setting-hours"
                  value={form.supportHours || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, supportHours: e.target.value }))}
                  placeholder="VD: 08:00 - 21:00 (Thứ 2 - Chủ Nhật)"
                  maxLength={200}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="setting-email">Email CSKH / Báo giá</Label>
                <Input
                  id="setting-email"
                  type="email"
                  value={form.email || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="VD: contact@store3d.vn"
                  maxLength={200}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="setting-address">Địa chỉ văn phòng / Xưởng</Label>
                <Input
                  id="setting-address"
                  value={form.address || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder="VD: Khu Công Nghệ Cao, TP. Thủ Đức, TP. Hồ Chí Minh"
                  maxLength={200}
                />
              </div>
            </CardContent>
          </Card>

          {/* Section 2: Social media */}
          <Card className="border-border bg-card/60 backdrop-blur-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2">
                <Globe className="size-5 text-primary" />
                <CardTitle className="text-base font-semibold">Mạng xã hội & Kênh kết nối</CardTitle>
              </div>
              <CardDescription>
                Liên kết các kênh cộng đồng và nhắn tin trực tiếp với khách hàng.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="setting-fb">Facebook Fanpage / Group URL</Label>
                <Input
                  id="setting-fb"
                  value={form.socialLinks?.facebook || ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      socialLinks: { ...prev.socialLinks, facebook: e.target.value },
                    }))
                  }
                  placeholder="VD: https://facebook.com/store3d.official"
                  maxLength={200}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="setting-zalo">Zalo OA / Hotline Zalo</Label>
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
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="setting-insta">Instagram Showcase URL</Label>
                <Input
                  id="setting-insta"
                  value={form.socialLinks?.instagram || ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      socialLinks: { ...prev.socialLinks, instagram: e.target.value },
                    }))
                  }
                  placeholder="VD: https://instagram.com/store3d_gallery"
                  maxLength={200}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={saving} className="min-h-11 min-w-[140px] gap-2">
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Đang lưu...
              </>
            ) : (
              <>
                <Save className="size-4" />
                Lưu cài đặt
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
