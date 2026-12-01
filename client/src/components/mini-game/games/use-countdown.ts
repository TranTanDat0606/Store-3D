import { useEffect, useRef, useState } from 'react'

/**
 * Shared round countdown. Fires `onEnd` exactly once when the window closes.
 * The callback is stored in a ref so re-renders never restart the timer.
 */
export function useCountdown(seconds: number, onEnd: () => void, running = true) {
  const [left, setLeft] = useState(seconds)
  const endRef = useRef(onEnd)
  endRef.current = onEnd
  const firedRef = useRef(false)

  useEffect(() => {
    if (!running) return
    firedRef.current = false
    setLeft(seconds)
    const startedAt = Date.now()
    const id = window.setInterval(() => {
      const remain = Math.max(0, seconds - Math.floor((Date.now() - startedAt) / 1000))
      setLeft(remain)
      if (remain <= 0 && !firedRef.current) {
        firedRef.current = true
        window.clearInterval(id)
        endRef.current()
      }
    }, 200)
    return () => window.clearInterval(id)
  }, [seconds, running])

  return left
}
