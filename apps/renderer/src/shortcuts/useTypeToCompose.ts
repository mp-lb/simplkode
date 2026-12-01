import { useEffect } from "react"
import { focusChat } from "./focusChat"

const EDITABLE = "input, textarea, select, [contenteditable='true']"

/**
 * Typing goes to the message box whenever focus is somewhere else that
 * doesn't take text (after a click on the sidebar or toolbar, say). Text
 * fields, dialogs and menus keep their own typing; Space and Enter still
 * press a focused button.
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

      // Text fields, dialogs and menus keep their own typing.
      const elsewhere =
        active instanceof Element &&
        (active.matches(EDITABLE) ||
          active.closest('[role="dialog"], [role="menu"]') !== null)

      // Focused before the key's default action, so the character lands in the box.
      if (!elsewhere) focusChat()
    }

    document.addEventListener("keydown", onKeyDown)

    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])
}
