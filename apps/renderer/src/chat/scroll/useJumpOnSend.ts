import { useEffect, useRef } from "react"

/** A transcript's newest message, as far as jumping on send cares. */
export type LatestMessage = {
  readonly id: string
  /** Whether the person sent it. */
  readonly fromUser: boolean
}

/**
 * Jumps to the newest message when the person sends one, even if they had
 * scrolled up. Messages already there when the chat opens don't count.
 */
export function useJumpOnSend(
  latest: LatestMessage | undefined,
  jumpToLatest: () => void
) {
  const lastId = latest?.id
  const lastIsUser = latest?.fromUser ?? false
  const seen = useRef<string | null>(null)

  useEffect(() => {
    if (lastId === undefined) return
    const before = seen.current
    seen.current = lastId
    if (before !== null && before !== lastId && lastIsUser) jumpToLatest()
  }, [lastId, lastIsUser, jumpToLatest])
}
