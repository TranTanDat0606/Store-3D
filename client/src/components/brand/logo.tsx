import { cn } from '@/lib/utils'

/**
 * 3D RUBY brand logo — Official RUBY Dynamic Slash asset extracted from official brand reference.
 * Metallic Silver chiseled mecha typography with dynamic Ruby Red slash (#C8102E / #E53950).
 *
 * Variants:
 * - 'mark':   Official RUBY Dynamic Slash mark (with 1x, 2x, 4x Retina srcset)
 * - 'lockup': Full horizontal lockup (3D badge + RUBY Dynamic Slash + Mecha subline)
 * - 'mono':   Monochrome/Admin lockup (3D badge + RUBY Dynamic Slash mark)
 */

export type LogoVariant = 'mark' | 'lockup' | 'mono'

interface LogoProps {
  variant: LogoVariant
  className?: string
  /** Accessible label; pass "" to mark the logo decorative (aria-hidden). */
  alt?: string
}

const RUBY_LOGO_1X = '/assets/brand/ruby-dynamic-slash.png'
const RUBY_LOGO_2X = '/assets/brand/ruby-dynamic-slash-2x.png'
const RUBY_LOGO_4X = '/assets/brand/ruby-dynamic-slash-4x.png'
const RUBY_SRCSET = `${RUBY_LOGO_1X} 1x, ${RUBY_LOGO_2X} 2x, ${RUBY_LOGO_4X} 4x`

export function Logo({ variant, className, alt }: LogoProps) {
  const decorative = alt === ''
  const a11y = decorative
    ? { 'aria-hidden': true as const }
    : { role: 'img' as const, 'aria-label': alt ?? '3D RUBY' }

  if (variant === 'mark') {
    return (
      <span {...a11y} className={cn('inline-flex items-center justify-center shrink-0', className)}>
        <img
          src={RUBY_LOGO_1X}
          srcSet={RUBY_SRCSET}
          alt={alt ?? '3D RUBY'}
          className="h-full w-auto max-h-10 object-contain drop-shadow-[0_2px_8px_rgba(200,16,46,0.25)]"
          loading="eager"
        />
      </span>
    )
  }

  if (variant === 'mono') {
    return (
      <span {...a11y} className={cn('inline-flex items-center gap-2.5 shrink-0', className)}>
        <span
          className="px-2 py-0.5 text-xs font-black tracking-widest text-white bg-primary rounded border border-primary/40 shadow-sm"
          style={{ fontFamily: "'Orbitron', sans-serif" }}
        >
          3D
        </span>
        <img
          src={RUBY_LOGO_1X}
          srcSet={RUBY_SRCSET}
          alt={alt ?? '3D RUBY'}
          className="h-8 w-auto object-contain drop-shadow-[0_2px_8px_rgba(200,16,46,0.25)]"
          loading="eager"
        />
      </span>
    )
  }

  // Horizontal lockup: 3D badge + official RUBY Dynamic Slash + subline
  return (
    <span {...a11y} className={cn('inline-flex items-center gap-3 shrink-0', className)}>
      <span
        className="px-2.5 py-1 text-sm font-black tracking-widest text-white bg-primary rounded border border-primary/40 shadow-sm"
        style={{ fontFamily: "'Orbitron', sans-serif" }}
      >
        3D
      </span>
      <div className="flex flex-col gap-1">
        <img
          src={RUBY_LOGO_1X}
          srcSet={RUBY_SRCSET}
          alt={alt ?? '3D RUBY'}
          className="h-8 sm:h-9 w-auto object-contain drop-shadow-[0_2px_8px_rgba(200,16,46,0.25)]"
          loading="eager"
        />
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-3 bg-primary" aria-hidden="true" />
          <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-muted-foreground leading-none">
            High-End Mecha &amp; 3D Collectibles
          </span>
          <span className="h-0.5 w-3 bg-primary" aria-hidden="true" />
        </span>
      </div>
    </span>
  )
}
