import { type ReactNode, useEffect, useState } from "react"

/**
 * How long a load may take before its loading state appears: longer than a
 * local load (the desktop reads off disk), short enough that a slow one
 * (remote control, over the relay) soon shows it's working.
 */
const revealAfterMs = 500

/**
 * A loading state that renders nothing at first and appears only if it's
 * still mounted after `revealAfterMs`, so a quick load never shows it, not
 * even for a frame.
 */
export function DelayedLoading({ children }: { children: ReactNode }) {
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setRevealed(true), revealAfterMs)
    return () => clearTimeout(timer)
  }, [])

  return revealed ? children : null
}
