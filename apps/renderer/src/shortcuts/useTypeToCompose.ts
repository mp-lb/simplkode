import { useEffect } from "react"
import { focusChat } from "./focusChat"

const EDITABLE = "input, textarea, select, [contenteditable='true']"

/**
 * Typing with nothing focused, or with focus on something in the chat that
 * isn't a text field (such as the send button), goes to the message box.
 * The sidebar keeps its own keys, and dialogs and menus theirs.
 */
export function useTypeToCompose() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.key.length !== 1 ||
        event.key === " " ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return

      const active = document.activeElement
      const nowhere = active === null || active === document.body

      const inChat =
        active instanceof Element &&
        active.closest('[data-focus-area="chat"]') !== null &&
        !active.matches(EDITABLE)

      // Focused before the key's default action, so the character lands in the box.
      if (nowhere || inChat) focusChat()
    }

    document.addEventListener("keydown", onKeyDown)

    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])
}
