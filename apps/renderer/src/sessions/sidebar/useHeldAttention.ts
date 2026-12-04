import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useState } from "react"

/**
 * The selected chat Needs attention keeps showing: once the selected chat is
 * in it, it stays until another is selected, so reading it doesn't whisk it
 * away from under the user. A chat there is hidden from every other section,
 * so it can only have been selected from Needs attention.
 */
export function useHeldAttention(
  selectedId: SessionId | null,
  attention: ReadonlyArray<SessionId>
): SessionId | null {
  const [held, setHeld] = useState<SessionId | null>(null)

  // Adjusted while rendering, so the chat never drops out for a frame.
  const next =
    selectedId !== null && attention.includes(selectedId)
      ? selectedId
      : held === selectedId
        ? held
        : null

  if (next !== held) setHeld(next)
  return next
}
