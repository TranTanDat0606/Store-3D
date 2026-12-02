import type { ComponentType, ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Shared auth layout — rebuilt from the latest Figma auth frames
 * (login `4:153`, register `4:233`): a brand poster on the left and a single
 * centred form column on the right. No card, no tabs, no glow.
 *
 * Asset note: the left poster is cropped from the Figma frame
 * (`public/assets/auth/auth-poster.png`) — the original artwork file cannot be
 * exported while the Figma MCP export is rate-limited.
 *
 * Server has no password-reset endpoint (`server/src/routes/auth.ts`), so the
 * "Quên mật khẩu?" / "Ghi nhớ đăng nhập" affordances shown in the frame are not
 * rendered (they would be dead controls).
 */

export type AuthTab = 'login' | 'register'

/** Password visibility toggle — button + aria-pressed per a11y requirement. */
export function PasswordToggle({
  pressed,
  onToggle,
  ariaLabel,
}: {
  pressed: boolean
  onToggle: () => void
  ariaLabel: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={ariaLabel}
      aria-pressed={pressed}
      className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex items-center rounded-md pr-4 transition-colors focus-visible:ring-ring/70 focus-visible:ring-2 focus-visible:outline-none"
    >
      {pressed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
  )
}

/** Optional wrapper kept for the password-toggle positioning. */
export function AuthInputWrap({
  className,
  children,
}: {
  icon?: ComponentType<{ className?: string }>
  className?: string
  children: ReactNode
}) {
  return <div className={cn('relative', className)}>{children}</div>
}

/** Input class shared by the auth forms (frame: 48px, hairline border, no icon). */
export const authInputClass =
  'h-12 rounded-lg border-[#E5E7EB] bg-white px-4 text-[14px] placeholder:text-[#9CA3AF]'

export function AuthShell({ children }: { active?: AuthTab; children: ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 lg:px-10 lg:py-7">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[560px_minmax(0,1fr)] lg:gap-10">
        {/* Brand poster (asset cropped from the Figma frame) */}
        <div className="order-2 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white lg:order-1 lg:max-h-[760px]">
          <img
            src="/assets/auth/auth-poster.png"
            alt="3D RUBY — mô hình in 3D và phụ kiện in 3D"
            className="h-full w-full object-cover"
            loading="lazy"
          />
        </div>

        {/* Form column */}
        <div className="order-1 flex flex-col justify-center lg:order-2">
          <div className="w-full max-w-[430px]">{children}</div>
        </div>
      </div>
    </section>
  )
}
