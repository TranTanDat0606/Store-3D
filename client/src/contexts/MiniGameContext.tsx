import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { rewardApi, type PendingPlay } from '@/services/rewardApi'

// Both dialogs are only needed when a play exists — keep them out of the
// initial bundle (the game registry is heavy).
const MiniGameInviteDialog = lazy(() =>
  import('@/components/mini-game/mini-game-invite-dialog').then((m) => ({
    default: m.MiniGameInviteDialog,
  }))
)
const MiniGameModal = lazy(() =>
  import('@/components/mini-game/mini-game-modal').then((m) => ({
    default: m.MiniGameModal,
  }))
)

/** Poll cadence while the tab is visible — cheap and far below the rate limit. */
const POLL_INTERVAL_MS = 60_000
/** Never re-fetch on rapid navigation; at most once per window. */
const ROUTE_REFRESH_THROTTLE_MS = 15_000

const DISMISS_PREFIX = 'ruby3d:minigame-invite-dismissed:'

/**
 * Routes where an unsolicited popup would interrupt a critical flow. The gift
 * badge still shows everywhere; only the automatic dialog is suppressed.
 */
const SUPPRESSED_PREFIXES = [
  '/thanh-toan',
  '/dang-nhap',
  '/dang-ky',
  // The order-detail page has its own "Nhận quà" entry point; an extra overlay
  // there would block it. The gift badge still shows everywhere.
  '/tai-khoan/don-hang/',
]

function isSuppressedRoute(pathname: string): boolean {
  return SUPPRESSED_PREFIXES.some((prefix) => {
    // A trailing slash means "this path and everything under it" (e.g. an
    // order-detail sub-route), while a bare prefix must match a full segment.
    if (prefix.endsWith('/')) return pathname.startsWith(prefix)
    return pathname === prefix || pathname.startsWith(`${prefix}/`)
  })
}

function dismissKey(userId: string) {
  return `${DISMISS_PREFIX}${userId}`
}

interface MiniGameContextValue {
  /** Completed orders still holding an unused play (server-derived). */
  pending: PendingPlay[]
  count: number
  loading: boolean
  inviteOpen: boolean
  /** Manual entry point (navbar badge). */
  openInvite: () => void
  /** "Chơi ngay" — open the game directly for one order. */
  playNow: (orderId: string) => void
  /** "Chơi sau" — close and stay quiet for the rest of this browser session. */
  playLater: () => void
  refresh: () => Promise<void>
}

const MiniGameContext = createContext<MiniGameContextValue | null>(null)

/**
 * Site-wide mini-game invitation.
 *
 * Entitlement is **never** computed here: the backend derives it from completed
 * orders (see `GET /api/rewards/pending-plays`) and this provider only mirrors
 * that answer. Polling is read-only, so it can never mint a play or a voucher.
 */
export function MiniGameProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  const [pending, setPending] = useState<PendingPlay[]>([])
  const [loading, setLoading] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [gameOpen, setGameOpen] = useState(false)
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState(false)

  const userId = user?._id ?? null
  const previousUserIdRef = useRef<string | null>(null)
  const lastFetchRef = useRef(0)
  const inFlightRef = useRef(false)

  // Re-read the per-user dismissal flag whenever the account changes, and clear
  // every dismissal key only on a real logout — never during the initial auth
  // bootstrap (where the user is briefly `null` but nobody logged out).
  useEffect(() => {
    const previousUserId = previousUserIdRef.current
    previousUserIdRef.current = userId
    if (!userId) {
      if (previousUserId) {
        try {
          for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
            const key = sessionStorage.key(i)
            if (key?.startsWith(DISMISS_PREFIX)) sessionStorage.removeItem(key)
          }
        } catch {
          // sessionStorage can be unavailable (private mode); dismissal is cosmetic.
        }
      }
      setDismissed(false)
      setPending([])
      setInviteOpen(false)
      setGameOpen(false)
      setActiveOrderId(null)
      return
    }
    try {
      setDismissed(sessionStorage.getItem(dismissKey(userId)) === '1')
    } catch {
      setDismissed(false)
    }
  }, [userId])

  const refresh = useCallback(async () => {
    if (!isAuthenticated || inFlightRef.current) return
    inFlightRef.current = true
    setLoading(true)
    try {
      const result = await rewardApi.pendingPlays()
      lastFetchRef.current = Date.now()
      setPending(result.plays)
    } catch {
      // Transient failure (offline, 5xx) must not clear the badge: keep the last
      // known answer. The next poll retries.
    } finally {
      inFlightRef.current = false
      setLoading(false)
    }
  }, [isAuthenticated])

  // Initial fetch once auth has settled, then poll while the tab is visible.
  useEffect(() => {
    if (isLoading || !isAuthenticated) return
    void refresh()

    const tick = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const onPlayed = () => void refresh()

    const timer = window.setInterval(tick, POLL_INTERVAL_MS)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    window.addEventListener('minigame:played', onPlayed)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
      window.removeEventListener('minigame:played', onPlayed)
    }
  }, [isLoading, isAuthenticated, refresh])

  // Light refresh on navigation, throttled so browsing never floods the API.
  useEffect(() => {
    if (!isAuthenticated) return
    if (Date.now() - lastFetchRef.current < ROUTE_REFRESH_THROTTLE_MS) return
    void refresh()
  }, [location.pathname, isAuthenticated, refresh])

  const dismiss = useCallback(() => {
    setInviteOpen(false)
    setDismissed(true)
    if (userId) {
      try {
        sessionStorage.setItem(dismissKey(userId), '1')
      } catch {
        // Cosmetic only — entitlement lives on the server.
      }
    }
  }, [userId])

  const openInvite = useCallback(() => setInviteOpen(true), [])

  const playNow = useCallback(
    (orderId: string) => {
      // Mark dismissed so the invite does not reopen right after the game; any
      // remaining plays stay reachable through the navbar badge.
      dismiss()
      setActiveOrderId(orderId)
      setGameOpen(true)
    },
    [dismiss]
  )

  const playLater = useCallback(() => dismiss(), [dismiss])

  const closeGame = useCallback(() => {
    setGameOpen(false)
    setActiveOrderId(null)
    void refresh()
  }, [refresh])

  // Auto-open the invite when the server says a play is waiting. Suppressed on
  // critical routes, after "Chơi sau", and while the game itself is open.
  const routeSuppressed = isSuppressedRoute(location.pathname)
  useEffect(() => {
    if (!isAuthenticated || dismissed || routeSuppressed) return
    if (gameOpen || inviteOpen) return
    if (pending.length > 0) setInviteOpen(true)
  }, [isAuthenticated, dismissed, routeSuppressed, gameOpen, inviteOpen, pending.length])

  // Nothing left to invite → make sure the dialog is not left open.
  useEffect(() => {
    if (inviteOpen && pending.length === 0) setInviteOpen(false)
  }, [inviteOpen, pending.length])

  const value = useMemo<MiniGameContextValue>(
    () => ({
      pending,
      count: pending.length,
      loading,
      inviteOpen,
      openInvite,
      playNow,
      playLater,
      refresh,
    }),
    [pending, loading, inviteOpen, openInvite, playNow, playLater, refresh]
  )

  return (
    <MiniGameContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        {inviteOpen && pending.length > 0 && (
          <MiniGameInviteDialog
            pending={pending}
            onPlayNow={playNow}
            onPlayLater={playLater}
            onClose={dismiss}
          />
        )}
        {activeOrderId && (
          <MiniGameModal
            open={gameOpen}
            onOpenChange={(open) => {
              if (!open) closeGame()
            }}
            orderId={activeOrderId}
            autoStart
          />
        )}
      </Suspense>
    </MiniGameContext.Provider>
  )
}

export function useMiniGame(): MiniGameContextValue {
  const ctx = useContext(MiniGameContext)
  if (!ctx) throw new Error('useMiniGame must be used within MiniGameProvider')
  return ctx
}
