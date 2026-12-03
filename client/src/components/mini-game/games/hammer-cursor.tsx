import { cn } from '@/lib'

export interface HammerCursorProps {
  /** Board-relative pointer position in CSS pixels. */
  x: number
  y: number
  visible: boolean
  swinging: boolean
}

/**
 * Pointer-following hammer used by whack-a-mole.
 *
 * The swing is a pure CSS transform transition (down 150 ms, back 150 ms) so it
 * stays in lockstep with the press and never depends on a cursor image.
 */
export function HammerCursor({ x, y, visible, swinging }: HammerCursorProps) {
  if (!visible) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-20 select-none"
      style={{ left: x, top: y, transform: 'translate(-14px, -54px)' }}
    >
      <div
        className={cn(
          'origin-[14px_54px] transition-transform duration-150 ease-out',
          swinging ? 'rotate-[38deg] translate-y-1' : '-rotate-[18deg]',
        )}
      >
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
          <defs>
            <linearGradient id="hammer-head" x1="8" y1="8" x2="44" y2="30" gradientUnits="userSpaceOnUse">
              <stop stopColor="#E5E7EB" />
              <stop offset="0.45" stopColor="#9CA3AF" />
              <stop offset="1" stopColor="#4B5563" />
            </linearGradient>
            <linearGradient id="hammer-handle" x1="34" y1="30" x2="56" y2="58" gradientUnits="userSpaceOnUse">
              <stop stopColor="#B45309" />
              <stop offset="1" stopColor="#78350F" />
            </linearGradient>
          </defs>
          <rect x="6" y="8" width="34" height="20" rx="4" fill="url(#hammer-head)" stroke="#374151" strokeWidth="2" />
          <rect x="12" y="12" width="8" height="12" rx="2" fill="#F9FAFB" opacity="0.55" />
          <rect
            x="36"
            y="19"
            width="12"
            height="34"
            rx="5"
            transform="rotate(-32 36 19)"
            fill="url(#hammer-handle)"
            stroke="#451A03"
            strokeWidth="2"
          />
          <circle cx="24" cy="18" r="2.5" fill="#FDE68A" opacity="0.7" />
        </svg>
      </div>
    </div>
  )
}
