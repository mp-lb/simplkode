import { useCallback, useRef, useState } from "react"
import type { MentionTrigger } from "./MentionTrigger"

const isSameTrigger = (
  a: MentionTrigger | null,
  b: MentionTrigger | null
): boolean =>
  a !== null && b !== null && a.kind === b.kind && a.rangeStart === b.rangeStart

/**
 * Tracks the active composer mention trigger. Edits open or update the menu
 * unless Escape dismissed that same trigger; moving the caret elsewhere clears
 * the dismissal without opening a new menu.
 */
export function useMentionTrigger() {
  const [trigger, setActive] = useState<MentionTrigger | null>(null)
  const activeRef = useRef<MentionTrigger | null>(null)
  const dismissedRef = useRef<MentionTrigger | null>(null)

  const activate = useCallback((next: MentionTrigger | null) => {
    activeRef.current = next
    setActive(next)
  }, [])

  const onEdit = useCallback(
    (candidate: MentionTrigger | null) => {
      if (isSameTrigger(dismissedRef.current, candidate)) {
        activate(null)
        return
      }

      dismissedRef.current = null
      activate(candidate)
    },
    [activate]
  )

  const onCaretMove = useCallback(
    (candidate: MentionTrigger | null) => {
      if (!isSameTrigger(dismissedRef.current, candidate)) {
        dismissedRef.current = null
      }

      activate(isSameTrigger(activeRef.current, candidate) ? candidate : null)
    },
    [activate]
  )

  const dismiss = useCallback(() => {
    dismissedRef.current = activeRef.current
    activate(null)
  }, [activate])

  const clear = useCallback(() => {
    dismissedRef.current = null
    activate(null)
  }, [activate])

  return { trigger, onEdit, onCaretMove, dismiss, clear }
}
