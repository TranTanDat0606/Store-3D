import { useCallback, useRef, useState } from 'react'
import { CloudUpload, X } from 'lucide-react'
import { cn, resolveImageUrl } from '@/lib/utils'
import { uploadApi } from '@/services'
import { getErrorMessage } from '@/services/apiClient'
import { toast } from 'sonner'

interface ImageUploadProps {
  images: string[]
  onChange: (images: string[]) => void
  max?: number
  /** Dropzone label (admin-product-edit screen copy: "+ Tải thêm ảnh mô hình"). */
  addLabel?: string
  /** Optional hint under the dropzone (admin-product-edit: server-corrected 5MB copy). */
  hint?: string
}

/**
 * PLAN 6 T4 — restyled for `admin-product-edit` screen (grid thumbnails + "Ảnh chính"
 * badge + full-width dashed dropzone). LEGACY MECHANISM PRESERVED byte-equivalently
 * (decision #8): multipart `POST /api/upload`, form field `image`, response `{url}`
 * → Cloudinary URL appended to `images` (services/index.ts:173-179).
 *
 * Client hints mirror the server limits (no server call is made when they trip):
 * - 5MB file cap = multer `limits.fileSize: 5 * 1024 * 1024` (routes/upload.ts:12);
 * - image/* only = fileFilter 'Chỉ chấp nhận file ảnh' (routes/upload.ts:13-16);
 * - image count cap = `images` max in `createProductSchema` (validators/product.ts:15)
 *   — page passes `max={8}`; categories page keeps `max={1}` (shared component).
 * Also used by `categories-page.tsx` → props stay optional/back-compatible.
 */
const MAX_FILE_BYTES = 5 * 1024 * 1024

export function ImageUpload({ images, onChange, max = 5, addLabel = 'Tải ảnh', hint }: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files) return
      const room = max - images.length
      if (room <= 0) {
        // Legacy silently returned here; surface the server rule instead (no POST attempted).
        toast.error(`Đã đạt giới hạn tối đa ${max} ảnh`)
        return
      }
      setReading(true)
      try {
        const skippedType: string[] = []
        const skippedSize: string[] = []
        const selected = Array.from(files)
          .filter((f) => {
            if (!f.type.startsWith('image/')) {
              skippedType.push(f.name)
              return false
            }
            if (f.size > MAX_FILE_BYTES) {
              skippedSize.push(f.name)
              return false
            }
            return true
          })
          .slice(0, room)
        // Client-side mirrors of the multer rules (routes/upload.ts:12-16) — honest copy, no request.
        if (skippedType.length > 0) toast.error(`Chỉ chấp nhận file ảnh: ${skippedType.join(', ')}`)
        if (skippedSize.length > 0) toast.error(`Vượt quá 5MB (giới hạn máy chủ): ${skippedSize.join(', ')}`)
        const urls: string[] = []
        for (const f of selected) {
          try {
            urls.push(await uploadApi.uploadImage(f))
          } catch (err) {
            toast.error(`${f.name}: ${getErrorMessage(err)}`)
          }
        }
        if (urls.length > 0) onChange([...images, ...urls])
        if (urls.length === 0 && selected.length > 0) {
          toast.error('Không có ảnh nào được tải lên. Vui lòng thử lại.')
        }
      } catch (err) {
        toast.error(getErrorMessage(err))
      } finally {
        setReading(false)
        if (inputRef.current) inputRef.current.value = ''
      }
    },
    [images, max, onChange]
  )

  return (
    <div className="space-y-2.5">
      {images.length > 0 && (
        <div className={cn('gap-2.5', images.length > 1 ? 'grid grid-cols-3' : 'flex flex-wrap')}>
          {images.map((img, i) => (
            <div
              key={i}
              className={cn(
                'group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted',
                i === 0 && 'border-2 border-primary',
              )}
            >
              <img src={resolveImageUrl(img)} alt={`Ảnh sản phẩm ${i + 1}`} className="size-full object-cover" />
              {/* Screen badge "Ảnh chính" on the first image (max>1 keeps the single category image clean). */}
              {i === 0 && max > 1 && (
                <span className="absolute top-1 left-1 rounded bg-primary px-1.5 py-0.5 text-[9px] font-bold tracking-tight text-primary-foreground">
                  Ảnh chính
                </span>
              )}
              <button
                type="button"
                onClick={() => onChange(images.filter((_, idx) => idx !== i))}
                aria-label={`Xóa ảnh ${i + 1}`}
                className="absolute top-1 right-1 rounded-full bg-black/70 p-1 text-destructive transition-opacity hover:bg-black focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Screen dropzone (full-width dashed card). */}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={reading}
        aria-busy={reading}
        className="flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed border-border bg-muted/40 p-5 text-center transition-colors hover:border-primary/70 disabled:pointer-events-none disabled:opacity-60"
      >
        <CloudUpload className="size-7 text-primary" />
        <span className="text-xs font-semibold text-foreground">{addLabel}</span>
        {hint && <span className="text-[10px] text-muted-foreground">{hint}</span>}
        {reading && <span className="text-[10px] font-semibold text-primary">Đang tải ảnh lên...</span>}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  )
}
