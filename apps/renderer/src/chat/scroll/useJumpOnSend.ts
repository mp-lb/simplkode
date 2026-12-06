import type { Entry } from "@mp-lb/simplcode-sessions"
import { useEffect, useRef } from "react"

/**
 * Jumps to the newest entry when the person sends a message, even if they
 * had scrolled up. Entries already there when the chat opens don't count.
 */
export function useJumpOnSend(
  entries: readonly Entry[] | undefined,
  jumpToLatest: () => void
) {
  const lastId = entries?.at(-1)?.id
  const lastIsUser = entries?.at(-1)?.type === "user"
  const seen = useRef<string | null>(null)

  useEffect(() => {
    if (lastId === undefined) return
    const before = seen.current
    seen.current = lastId
    if (before !== null && before !== lastId && lastIsUser) jumpToLatest()
  }, [lastId, lastIsUser, jumpToLatest])
}
