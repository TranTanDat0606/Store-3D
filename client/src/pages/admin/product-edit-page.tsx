import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  ArrowLeft,
  Check,
  Eye,
  Info,
  Lightbulb,
  Ratio,
  TriangleAlert,
  Trash2,
} from 'lucide-react'
import { productApi, categoryApi, type ProductPayload } from '@/services'
import { getErrorMessage } from '@/services/apiClient'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ImageUpload } from '@/components/admin/image-upload'
import { PRODUCT_STATUS_META } from './products-page'
import { calculateDiscountPercent, formatCurrency, formatDate } from '@/lib'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import type { Category, Product, ProductMaterial, ProductStatus, PrinterType } from '@/types'

/**
 * PLAN 6 T4 — `admin-product-edit` rebuilt to `.stitch/designs/admin-product-edit.html`
 * (survey §1.3 · plan decisions #4/#5/#6/#7/#8 · AC4/AC5/AC7/AC8).
 *
 * ── SECTION INVENTORY (screen ↔ `server/src/validators/product.ts`) ──────────
 * RENDERED (field in BOTH screen and validator):
 * - "Thông tin cơ bản": "Tên sản phẩm mô hình 3D *" → `name` (:12, 2–200);
 *   "Đường dẫn tĩnh (Slug URL SEO)" → `slug` (:13, optional) rendered READ-ONLY
 *   (server owns slug generation — `ensureUniqueSlug`, productService.ts:258-261;
 *   legacy payload never carried `slug` → P0 byte-preserve forbids adding it);
 *   "Mô tả chi tiết & Quy cách hoàn thiện" + real "Số từ: n" → `description`
 *   (:14, plain text ≤5000 — rich-text toolbar NOT rendered, survey §1.3 logged
 *   divergence: server stores plain text, a toolbar would author markup the
 *   server/PDP cannot render).
 * - "Phân loại & Đặc tính in 3D": "Danh mục chuyên biệt" → `category` (:16
 *   required); "Chất liệu in tương thích" chips → `material` (:4-6 enum
 *   PLA|PETG|ABS|Resin — SINGLE-value field, so single-select chips labeled with
 *   the enum values only, per survey §1.3 "render enum labels only"; the design's
 *   marketing chip names ("Resin 8K Ultra (Chính xác cao)" etc.) and the
 *   multi-select hint "(Chọn các loại nhựa sẵn sàng nạp vật tư)" are omitted);
 *   "Công nghệ in chủ đạo" radio cards → `printerType` (:7-9 FDM|Resin Printer;
 *   card copy kept verbatim with the server enum shown as a mono chip for an
 *   honest mapping; design badges "Khuyên dùng"/"AMS Dual" = unbacked marketing
 *   claims → omitted); "Kích thước (D x R x C)" → `size` (:19, ≤100).
 * - "Giá bán & Quản lý tồn kho": "Giá niêm yết gốc (VND)" → `originalPrice`
 *   (:21 ≥0); "Giá khuyến mãi ưu đãi" → `salePrice` (:22 ≥0, legacy stricter
 *   `> 0` check preserved); "Tồn kho sẵn sàng giao" → `stock` (:20 int ≥0);
 *   "Trạng thái bán hàng" → `status` (:23 enum active|inactive|out-of-stock,
 *   screen option labels mapped 1:1); "Đặt làm Sản phẩm nổi bật (Featured)" →
 *   `featured` (:24 boolean).
 * - "Thư viện ảnh (n/8 ảnh)" + "Tối đa 8 ảnh" → `images` (:15, 1–8) via the
 *   legacy upload mechanism (decision #8 — see `image-upload.tsx`).
 * - "Vùng nguy hiểm" → "Xóa sản phẩm này" → confirm → `DELETE /api/products/:id`.
 *
 * OMITTED screen fields with NO server field/endpoint (survey §1.3 + §6.11):
 * - "Trọng lượng hoàn thiện" / "Tỷ lệ điêu khắc (Scale)" — no weight/scale keys
 *   in `createProductSchema` (validators/product.ts:11-25).
 * - "Mã SKU kiểm kê" — no SKU field (validators/product.ts:11-25; products list
 *   T3 ledger made the same call).
 * - "Cho phép đặt hàng in theo yêu cầu (Print-on-demand)…" checkbox — no POD
 *   field anywhere in the product validator/model.
 * - Entire "Tệp 3D & Cấu hình xưởng in" card (STL/CAD list, "Tải lên bản vẽ
 *   STL / CAD bổ sung") — no 3D-file field AND no non-image upload endpoint:
 *   `POST /api/upload` is `image/*`-only with a single `image` field
 *   (server/src/routes/upload.ts:10-17). Rendering it would offer a dead upload
 *   → omitted honestly.
 * - "Tùy chọn nâng cao" header button (no backing behavior), sticky-footer
 *   auto-save line "Lần lưu tự động gần nhất: …" (no autosave exists — legacy
 *   has none either).
 * - "ID: AUTO_GEN" meta renders verbatim on new; on edit it shows the REAL
 *   `_id` (loaded page data, decision #4).
 *
 * ── VALIDATION (client mirrors server, no POST when invalid) ────────────────
 * `validateForm()` below enforces each `createProductSchema` rule with its cite;
 * legacy messages kept for the 4 legacy checks (rules unchanged), server
 * verbatim messages for the added rules. Server errors still surface inline via
 * the legacy `error` banner (decision #6: 400/403 inline honest, 409 = global
 * toast only — handled by `apiClient.ts:32`).
 *
 * ── P0 PAYLOAD PRESERVE ─────────────────────────────────────────────────────
 * `EMPTY_FORM` and the load-mapping keep EXACTLY the legacy 12 keys
 * (name, description, images, category, material, printerType, size, stock,
 * originalPrice, salePrice, status, featured) — create/update bodies are
 * byte-identical to the pre-rebuild page (no slug/weight/sku/POD added);
 * save → `toast` → `navigate('/admin/san-pham')` and delete → `remove` → toast
 * → navigate are the legacy flows, unchanged.
 *
 * Design divergences logged: legacy 2-panel preview dropped (screen has the
 * image library card instead), rating/reviewCount panel has no screen slot.
 */

/** Legacy payload — keys byte-identical to pre-T4 `EMPTY_FORM` (P0). */
const EMPTY_FORM: ProductPayload = {
  name: '',
  description: '',
  images: [],
  category: '',
  material: 'PLA',
  printerType: 'FDM',
  size: '',
  stock: 0,
  originalPrice: 0,
  salePrice: 0,
  status: 'active',
  featured: false,
}

/** Server material enum labels only (validators/product.ts:4-6; survey §1.3). */
const MATERIAL_OPTIONS: readonly ProductMaterial[] = ['PLA', 'PETG', 'ABS', 'Resin']

/** Screen card copy (verbatim) ↔ server `printerType` enum (validators/product.ts:7-9). */
const PRINTER_OPTIONS: { value: PrinterType; title: string; desc: string }[] = [
  {
    value: 'Resin Printer',
    title: 'Resin SLA / DLP 8K',
    desc: 'Độ phân giải siêu mịn layer 0.02mm, thích hợp mô hình tĩnh điêu khắc có vi chi tiết sắc nét và bề mặt bóng bẩy.',
  },
  {
    value: 'FDM',
    title: 'FDM Pro Đa Màu',
    desc: 'Sợi nhựa đùn đa sắc nhiệt độ cao, thích hợp cấu trúc bền cơ học, đồ chơi khớp động hoặc linh kiện cỡ lớn.',
  },
]

/** Screen "Trạng thái bán hàng" option labels ↔ `ProductStatus` enum values (:23 + types/index.ts:44). */
const STATUS_OPTIONS: { value: ProductStatus; label: string }[] = [
  { value: 'active', label: 'Đang mở bán (Sẵn sàng nhận thanh toán & giao hàng)' },
  { value: 'inactive', label: 'Tạm ngưng nhận đơn (Bảo trì khuôn in hoặc thiếu nguyên liệu)' },
  { value: 'out-of-stock', label: 'Hết hàng chờ in thêm (Đưa vào danh sách đăng ký nhận tin)' },
]

type FieldKey =
  | 'name' | 'category' | 'images' | 'description' | 'size'
  | 'stock' | 'originalPrice' | 'salePrice'

type FieldErrors = Partial<Record<FieldKey, string>>

/**
 * Client validation = `createProductSchema` rules, each cited
 * (server/src/validators/product.ts:11-25). Rules/messages from the legacy page
 * are preserved where they already enforced the same field; added rules use the
 * server's verbatim messages. Returning errors means NO network call (legacy
 * no-POST semantics kept).
 */
function validateForm(form: ProductPayload): FieldErrors {
  const errs: FieldErrors = {}
  const name = form.name.trim()
  if (!name) {
    errs.name = 'Vui lòng nhập tên sản phẩm' // legacy required check (same rule as :12 min 2)
  } else if (name.length < 2) {
    errs.name = 'Tên sản phẩm tối thiểu 2 ký tự' // :12
  } else if (name.length > 200) {
    errs.name = 'Tên sản phẩm tối đa 200 ký tự' // :12
  }
  if (!form.category) errs.category = 'Vui lòng chọn danh mục' // legacy required (rule = :16 'Danh mục là bắt buộc')
  if (form.images.length === 0) {
    errs.images = 'Vui lòng thêm ít nhất một hình ảnh' // legacy required (rule = :15 min 1)
  } else if (form.images.length > 8) {
    errs.images = 'Sản phẩm tối đa 8 hình ảnh' // :15 max 8 (server verbatim)
  }
  if ((form.description ?? '').trim().length > 5000) errs.description = 'Mô tả tối đa 5000 ký tự' // :14
  if ((form.size ?? '').trim().length > 100) errs.size = 'Kích thước tối đa 100 ký tự' // :19
  if (!Number.isInteger(form.stock)) {
    errs.stock = 'Số lượng phải là số nguyên' // :20
  } else if (form.stock < 0) {
    errs.stock = 'Tồn kho không được âm' // :20
  }
  if (!(form.originalPrice >= 0)) errs.originalPrice = 'Giá gốc không được âm' // :21
  if (form.salePrice <= 0) errs.salePrice = 'Giá bán phải lớn hơn 0' // legacy stricter-than-server check preserved (server :22 is min 0)
  // material/printerType/status/featured cannot be invalid here: select/chips/
  // checkbox UI only emits enum values/booleans (validators/product.ts:4-9,:23-24).
  return errs
}

/** Inline per-field error (aria-describedby target, `role="alert"`). */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="text-xs text-destructive">
      {message}
    </p>
  )
}

/** Section card matching Figma `47:31279` — white surface, 1px border, 12px radius. */
function SectionCard({
  title,
  desc,
  meta,
  children,
}: {
  title: string
  desc?: string
  meta?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] leading-6 font-bold text-[#111827]">{title}</h2>
          {desc && <p className="mt-1 text-[12px] leading-4 text-[#6B7280]">{desc}</p>}
        </div>
        {meta}
      </div>
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  )
}

export default function AdminProductEditPage() {
  const { id = 'new' } = useParams()
  const navigate = useNavigate()
  const isNew = id === 'new'

  const [product, setProduct] = useState<Product | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState<ProductPayload>(EMPTY_FORM)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [loading, setLoading] = useState(!isNew)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Title (T1): product name once loaded, static fallback on new/pending load.
  useDocumentTitle(isNew ? 'Thêm sản phẩm mới' : (product?.name ?? 'Chỉnh sửa sản phẩm'))

  useEffect(() => {
    categoryApi.all().then(setCategories).catch(() => {})
  }, [])

  useEffect(() => {
    if (isNew) return
    let cancelled = false
    setLoading(true)
    productApi
      .getById(id)
      .then((p) => {
        if (cancelled) return
        setProduct(p)
        setForm({
          name: p.name,
          description: p.description,
          images: p.images,
          category: typeof p.category === 'object' ? p.category._id : p.category,
          material: p.material,
          printerType: p.printerType,
          size: p.size,
          stock: p.stock,
          originalPrice: p.originalPrice,
          salePrice: p.salePrice,
          status: p.status,
          featured: p.featured,
        })
      })
      .catch(() => navigate('/admin/san-pham', { replace: true }))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, isNew, navigate])

  const set = <K extends keyof ProductPayload>(key: K, value: ProductPayload[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSave = async () => {
    setError('')
    const nextErrors = validateForm(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return // inline errors, NO request (mirrors server)
    setSaving(true)
    try {
      // P0: payload byte-identical to legacy (same `form` shape, no extra keys).
      if (isNew) {
        await productApi.create(form)
        toast.success('Tạo sản phẩm thành công')
      } else {
        await productApi.update(id, form)
        toast.success('Cập nhật sản phẩm thành công')
      }
      navigate('/admin/san-pham') // legacy post-save navigation preserved
    } catch (err) {
      setError(getErrorMessage(err)) // 400/403/404 inline honest (decision #6); 409 already global toast
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (isNew) return
    try {
      await productApi.remove(id)
      toast.success('Xóa sản phẩm thành công')
      navigate('/admin/san-pham') // legacy post-delete navigation preserved
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-[30rem] rounded-xl bg-[#E5E7EB]" />
        <Skeleton className="h-[30rem] rounded-xl bg-[#E5E7EB]" />
      </div>
    )
  }

  const wordCount = (form.description ?? '').trim() ? form.description!.trim().split(/\s+/).length : 0
  const discount = calculateDiscountPercent(form.originalPrice, form.salePrice)
  const slugBase = `${window.location.origin}/san-pham/`
  const statusMeta = PRODUCT_STATUS_META[form.status ?? 'active']
  const categoryName =
    categories.find((c) => c._id === form.category)?.name ??
    (product && typeof product.category === 'object' ? product.category.name : '—')

  return (
    <div className="space-y-6 pb-28">
      {/* ============ Page header: back link + H1 + sub-line (Figma `47:31279`) ============ */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <Link
            to="/admin/san-pham"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6B7280] transition-colors hover:text-[#DC2626]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Quay lại danh sách sản phẩm
          </Link>
          <h1 className="mt-4 text-[26px] leading-tight font-bold tracking-tight text-[#111827] lg:text-[30px]">
            {isNew ? 'Thêm sản phẩm mới' : `Chỉnh sửa ${product?.name ?? ''}`}
          </h1>
          <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">
            {isNew
              ? 'Tạo hồ sơ sản phẩm mới cho cửa hàng.'
              : `${product?.slug ? product.slug.toUpperCase() : 'Sản phẩm'} · Cập nhật thông tin đang hiển thị trên cửa hàng.`}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 md:pt-7">
          {/* Legacy "Xem trang sản phẩm" link kept (hidden on new — no slug until saved). */}
          {!isNew && product && (
            <Button
              variant="outline"
              asChild
              className="min-h-10 border-[#E5E7EB] bg-white text-[12px] font-semibold text-[#111827] hover:border-[#DC2626] hover:text-[#DC2626]"
            >
              <Link to={`/san-pham/${product.slug}`}>
                <Eye className="size-4" aria-hidden="true" />
                Xem trước trên web
              </Link>
            </Button>
          )}
          {/* Omitted: "Tùy chọn nâng cao" — no backing behavior (no advanced-options payload/endpoint). */}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* ============ Two-column workspace (screen: lg 8/4) ============ */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* ─────────── LEFT COLUMN ─────────── */}
        <div className="space-y-6 lg:col-span-8">
          {/* CARD 1: THÔNG TIN CƠ BẢN */}
          <SectionCard
            title="Thông tin cơ bản"
            desc="Tên nhận diện, đường dẫn URL chuẩn SEO và bài giới thiệu chi tiết."
            meta={
              <span className="max-w-[40%] truncate font-mono text-[11px] text-[#9CA3AF]" title={product?._id}>
                {isNew ? 'ID: AUTO_GEN' : `ID: ${product?._id}`}
              </span>
            }
          >
            <div className="space-y-1.5">
              <Label htmlFor="prod-name" className="text-[12px] font-medium text-[#4B5563]">
                Tên sản phẩm mô hình 3D <span className="text-destructive">*</span>
              </Label>
              <Input
                id="prod-name"
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="Nhập tên sản phẩm đầy đủ và chi tiết..."
                className="h-10 border-[#E5E7EB] bg-white text-[13px] shadow-none"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? 'prod-name-error' : undefined}
              />
              <FieldError id="prod-name-error" message={errors.name} />
            </div>

            {/* `slug` IS in the validator (:13) but legacy never sent it — server generates it
                (ensureUniqueSlug) → read-only display, payload untouched (P0). */}
            <div className="space-y-1.5">
              <Label htmlFor="prod-slug" className="text-[12px] font-medium text-[#4B5563]">Đường dẫn tĩnh (Slug URL SEO)</Label>
              <div className="flex min-w-0">
                {/* Origin prefix hidden under sm to keep overflow 0 @375/390 (screen shows the full
                    `store3d.vn/san-pham/` prefix; we render the REAL origin — the design domain is
                    not verifiable from this codebase). */}
                <span className="hidden shrink-0 items-center rounded-l-lg border border-r-0 border-border bg-muted px-3 font-mono text-xs text-muted-foreground sm:inline-flex">
                  {slugBase}
                </span>
                <Input
                  id="prod-slug"
                  readOnly
                  value={product?.slug ?? ''}
                  placeholder="Tự sinh khi lưu sản phẩm"
                  className="min-w-0 border-[#E5E7EB] bg-white font-mono text-xs text-primary sm:rounded-l-none"
                />
              </div>
              {isNew && (
                <p className="text-[11px] text-muted-foreground">
                  Slug tự sinh từ tên sản phẩm khi lưu (máy chủ tạo slug duy nhất).
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="prod-desc" className="text-[12px] font-medium text-[#4B5563]">Mô tả chi tiết &amp; Quy cách hoàn thiện</Label>
                {/* Real client-side count of the loaded/typed text (no fabricated figure). */}
                <span className="text-xs text-muted-foreground">
                  Số từ: <strong className="font-mono text-primary">{wordCount}</strong>
                </span>
              </div>
              {/* Plain textarea = server contract (≤5000 plain text); screen's rich-text toolbar
                  omitted — server stores plain text (survey §1.3 divergence logged in page JSDoc). */}
              <Textarea
                id="prod-desc"
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
                rows={7}
                placeholder="Mô tả chi tiết sản phẩm..."
                className="min-h-[160px] border-[#E5E7EB] bg-white text-[13px] shadow-none"
                aria-invalid={errors.description ? true : undefined}
                aria-describedby={errors.description ? 'prod-desc-error' : undefined}
              />
              <FieldError id="prod-desc-error" message={errors.description} />
            </div>
          </SectionCard>

          {/* CARD 2: PHÂN LOẠI & ĐẶC TÍNH IN 3D */}
          <SectionCard
            title="Phân loại & Đặc tính in 3D"
            desc="Xác định vật liệu in, công nghệ sản xuất và kích thước thực thể."
          >
            <div className="space-y-1.5">
              <Label htmlFor="prod-category" className="text-[12px] font-medium text-[#4B5563]">
                Danh mục chuyên biệt <span className="text-destructive">*</span>
              </Label>
              <Select value={form.category} onValueChange={(v) => set('category', v)}>
                <SelectTrigger
                  id="prod-category"
                  className="h-10 w-full border-[#E5E7EB] bg-white text-[13px] shadow-none"
                  aria-invalid={errors.category ? true : undefined}
                  aria-describedby={errors.category ? 'prod-category-error' : undefined}
                >
                  <SelectValue placeholder="Chọn danh mục" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat._id} value={cat._id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError id="prod-category-error" message={errors.category} />
            </div>

            {/* Material chips: screen visual, SINGLE select (server field is one enum value). */}
            <div className="space-y-2">
              <Label>Chất liệu in tương thích</Label>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Chất liệu in tương thích">
                {MATERIAL_OPTIONS.map((m) => {
                  const selected = form.material === m
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => set('material', m)}
                      className={cn(
                        'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                        selected
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-muted text-muted-foreground hover:border-primary/50 hover:text-foreground',
                      )}
                    >
                      {selected && <Check className="size-3.5" />}
                      {m}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Công nghệ in chủ đạo</Label>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2" role="radiogroup" aria-label="Công nghệ in chủ đạo">
                {PRINTER_OPTIONS.map((opt) => {
                  const selected = form.printerType === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => set('printerType', opt.value)}
                      className={cn(
                        'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors',
                        selected
                          ? 'border-2 border-primary bg-primary/5'
                          : 'border-border bg-muted hover:border-border',
                      )}
                    >
                      <span
                        className={cn(
                          'mt-0.5 size-4 shrink-0 rounded-full border-2',
                          selected ? 'border-primary bg-primary/40' : 'border-input bg-background',
                        )}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className={cn('text-xs font-bold', selected ? 'text-primary' : 'text-foreground')}>
                            {opt.title}
                          </span>
                          {/* Honest mapping: marketing card title → server enum value sent in payload. */}
                          <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {opt.value}
                          </span>
                        </span>
                        <span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">{opt.desc}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="prod-size" className="text-[12px] font-medium text-[#4B5563]">Kích thước (D x R x C)</Label>
                <div className="relative">
                  <Input
                    id="prod-size"
                    value={form.size}
                    onChange={(e) => set('size', e.target.value)}
                    placeholder="VD: 28 x 18 x 30 cm"
                    className="h-10 border-[#E5E7EB] bg-white pr-9 text-[13px] shadow-none"
                    aria-invalid={errors.size ? true : undefined}
                    aria-describedby={errors.size ? 'prod-size-error' : undefined}
                  />
                  <Ratio className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
                </div>
                <FieldError id="prod-size-error" message={errors.size} />
              </div>
              {/* Omitted: "Trọng lượng hoàn thiện" / "Tỷ lệ điêu khắc (Scale)" — no weight/scale
                  fields in `createProductSchema` (validators/product.ts:11-25). */}
            </div>
          </SectionCard>

          {/* CARD 3: GIÁ BÁN & QUẢN LÝ TỒN KHO */}
          <SectionCard
            title="Giá bán & Tồn kho"
            desc="Biểu giá VND và số lượng sẵn sàng giao."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="prod-original-price" className="text-[12px] font-medium text-[#4B5563]">Giá niêm yết gốc (VND)</Label>
                {/* Input behavior preserved from legacy (`type=number` + Number()); screen adds the
                    ₫ formatting as a read-only preview derived from the same value. */}
                <Input
                  id="prod-original-price"
                  type="number"
                  min={0}
                  value={form.originalPrice || ''}
                  onChange={(e) => set('originalPrice', Number(e.target.value))}
                  className="h-10 border-[#E5E7EB] bg-white font-mono text-[13px] shadow-none"
                  aria-invalid={errors.originalPrice ? true : undefined}
                  aria-describedby={errors.originalPrice ? 'prod-original-price-error' : undefined}
                />
                <p className="font-mono text-[11px] text-[#9CA3AF] line-through">
                  {formatCurrency(form.originalPrice)}
                </p>
                <FieldError id="prod-original-price-error" message={errors.originalPrice} />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="prod-sale-price" className="text-[12px] font-medium text-[#4B5563]">Giá khuyến mãi ưu đãi</Label>
                  {/* Real arithmetic on the two loaded form values (calculateDiscountPercent), not a mock. */}
                  {discount > 0 && (
                    <span className="rounded bg-destructive/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-destructive">
                      -{discount}%
                    </span>
                  )}
                </div>
                <Input
                  id="prod-sale-price"
                  type="number"
                  min={0}
                  value={form.salePrice || ''}
                  onChange={(e) => set('salePrice', Number(e.target.value))}
                  className="h-10 border-[#E5E7EB] bg-white font-mono text-[13px] font-semibold text-[#DC2626] shadow-none"
                  aria-invalid={errors.salePrice ? true : undefined}
                  aria-describedby={errors.salePrice ? 'prod-sale-price-error' : undefined}
                />
                <p className="font-mono text-[11px] font-semibold text-primary">{formatCurrency(form.salePrice)}</p>
                <FieldError id="prod-sale-price-error" message={errors.salePrice} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-stock" className="text-[12px] font-medium text-[#4B5563]">Tồn kho sẵn sàng giao</Label>
                <Input
                  id="prod-stock"
                  type="number"
                  min={0}
                  step={1}
                  value={form.stock || ''}
                  onChange={(e) => set('stock', Number(e.target.value))}
                  className="h-10 border-[#E5E7EB] bg-white font-mono text-[13px] shadow-none"
                  aria-invalid={errors.stock ? true : undefined}
                  aria-describedby={errors.stock ? 'prod-stock-error' : undefined}
                />
                <p className="font-mono text-[11px] text-muted-foreground">{form.stock.toLocaleString('vi-VN')} sản phẩm</p>
                <FieldError id="prod-stock-error" message={errors.stock} />
              </div>
              {/* Omitted: "Mã SKU kiểm kê" — no SKU field in the product validator (see page JSDoc). */}
            </div>

            <p className="border-t border-[#F1F2F4] pt-4 text-[11px] leading-4 text-[#6B7280]">
              Đơn vị tiền tệ: VND · Không thay đổi dữ liệu khi chưa lưu.
            </p>
          </SectionCard>

          {/* DANGER ZONE — screen block verbatim; confirm dialog per overlays-spec TILE 02 template
              (overlays-spec.html:266-351 — warning icon + title + body + info box + keep/confirm
              footer; plan decision #7: no product-specific dialog is drawn on the screen, so the
              spec's destructive template is used). */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h3 className="text-[13px] font-bold text-[#B91C1C]">Vùng nguy hiểm</h3>
              <p className="mt-0.5 text-[11px] leading-4 text-[#7F1D1D]">
                Gỡ bỏ hoàn toàn sản phẩm, model CAD và lịch sử thông số kỹ thuật khỏi cơ sở dữ liệu.
              </p>
            </div>
            {!isNew && product && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="min-h-10 shrink-0 border-[#FCA5A5] bg-white text-[12px] font-semibold text-[#B91C1C] hover:border-[#B91C1C] hover:bg-[#FEE2E2] hover:text-[#B91C1C]">
                    <Trash2 className="size-4" />
                    Xóa sản phẩm này
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <div className="flex items-start gap-3.5">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
                        <TriangleAlert className="size-5" />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <AlertDialogTitle>{`Xóa sản phẩm "${product.name}"?`}</AlertDialogTitle>
                        <AlertDialogDescription>
                          Hành động này không thể hoàn tác. Sản phẩm sẽ rời khỏi danh mục và trang công khai ngay lập tức.
                        </AlertDialogDescription>
                      </div>
                    </div>
                  </AlertDialogHeader>
                  {/* Honest result display — read from `productService.remove` (productService.ts:271-275):
                      the Product document only; NO cascade to orders/reviews/wishlist. */}
                  <div className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-background/60 p-2.5 text-[11px] leading-relaxed text-muted-foreground">
                    <Info className="mt-0.5 size-4 shrink-0 text-destructive" />
                    <span>
                      Máy chủ chỉ xóa hồ sơ sản phẩm, không có tác động cascade (productService.ts:271-275):
                      các đơn hàng đã đặt vẫn giữ ảnh chụp tên/giá tại mục đơn hàng; đánh giá và danh sách yêu thích
                      đang tham chiếu sản phẩm này không bị xóa theo.
                    </span>
                  </div>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Giữ sản phẩm</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={handleDelete}
                    >
                      Xác nhận xóa
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>

        {/* ─────────── RIGHT COLUMN ─────────── */}
        <div className="order-first space-y-5 lg:order-none lg:col-span-4">
          <SectionCard title="Trạng thái sản phẩm">
            {/* Real `status` field (no server draft enum exists — products T3 ledger). */}
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold',
                statusMeta.className,
              )}
            >
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
              {statusMeta.label}
            </span>

            <div className="space-y-1.5">
              <Label htmlFor="prod-status" className="text-[12px] font-medium text-[#4B5563]">
                Hiển thị trên cửa hàng
              </Label>
              <Select value={form.status} onValueChange={(v) => set('status', v as ProductStatus)}>
                <SelectTrigger id="prod-status" className="h-10 w-full border-[#E5E7EB] text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <label
              htmlFor="prod-featured"
              className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3 transition-colors hover:bg-[#F3F4F6]"
            >
              <input
                id="prod-featured"
                type="checkbox"
                checked={form.featured}
                onChange={(e) => set('featured', e.target.checked)}
                className="mt-0.5 size-4 shrink-0 rounded border-[#D1D5DB] accent-[#DC2626]"
              />
              <span className="text-[12px]">
                <span className="block font-semibold text-[#111827]">Sản phẩm nổi bật</span>
                <span className="mt-0.5 block text-[11px] leading-4 text-[#6B7280]">
                  Ưu tiên hiển thị trên trang chủ.
                </span>
              </span>
            </label>
            {/* Omitted: "Cho phép đặt hàng in theo yêu cầu (Print-on-demand)…" — no POD field in
                `createProductSchema`/Product model (validators/product.ts:11-25). */}

            <dl className="space-y-2 border-t border-[#F1F2F4] pt-4 text-[12px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Chủ đề</dt>
                <dd className="truncate font-medium text-[#111827]">{categoryName}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Lần cập nhật gần nhất</dt>
                <dd className="text-right font-medium text-[#111827]">
                  {isNew || !product ? 'Chưa lưu' : formatDate(product.updatedAt)}
                </dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard
            title={`Thư viện hình ảnh (${form.images.length}/8)`}
            meta={<span className="shrink-0 font-mono text-[11px] text-[#9CA3AF]">Tối đa 8 ảnh</span>}
          >
            {/* C7 + decision #8: current images via `resolveImageUrl` inside ImageUpload; upload =
                multipart POST /api/upload field `image` (legacy mechanism, restyled). 1–8 and 5MB
                enforced per validators/product.ts:15 + routes/upload.ts:12. */}
            <ImageUpload
              images={form.images}
              onChange={(images) => set('images', images)}
              max={8}
              addLabel="+ Tải thêm ảnh mô hình"
              hint="PNG, JPG, WebP tối đa 5MB. Khuyến nghị ảnh nền đen vuông 1:1."
            />
            <FieldError id="prod-images-error" message={errors.images} />
            {/* Screen tip box (static copy, no data claim). */}
            <div className="space-y-1.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#DC2626]">
                <Lightbulb className="size-3.5" aria-hidden="true" />
                Mẹo chụp ảnh chuẩn Obsidian
              </div>
              <p className="text-[11px] leading-relaxed text-[#6B7280]">
                Sử dụng ánh sáng viền (rim light) màu xanh dương nhẹ để làm nổi bật từng góc cạnh điêu khắc 3D
                trên phông nền đen thuần.
              </p>
            </div>
          </SectionCard>

          {/* Omitted section (survey §1.3 / §6.11): "Tệp 3D & Cấu hình xưởng in" — STL/CAD list +
             "Tải lên bản vẽ STL / CAD bổ sung". `createProductSchema` has NO 3D-file field and the
             only upload endpoint is image/* single-field (routes/upload.ts:10-17) → rendering the
             card would ship a dead/fake upload → omitted honestly (server-addendum candidate). */}
        </div>
      </div>

      {/* ============ STICKY ACTION FOOTER (Figma footer; auto-save line omitted — no autosave) ============ */}
      <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-[#E5E7EB] bg-white/95 backdrop-blur-md lg:left-[260px]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-6">
          <p className="text-[11px] leading-4 text-[#6B7280]">
            Giá niêm yết hiện tại: <span className="font-medium text-[#111827]">{formatCurrency(form.salePrice)}</span>
            {' · '}Tồn kho: <span className="font-medium text-[#111827]">{form.stock.toLocaleString('vi-VN')}</span>
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => navigate('/admin/san-pham')}
              className="min-h-10 border-[#E5E7EB] bg-white px-5 text-[13px] font-semibold text-[#111827] hover:border-[#DC2626] hover:text-[#DC2626]"
            >
              Hủy
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="min-h-10 bg-[#DC2626] px-5 text-[13px] font-semibold text-white hover:bg-[#B91C1C]"
            >
              {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
