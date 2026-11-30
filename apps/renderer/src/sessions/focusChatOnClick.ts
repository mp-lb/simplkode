import type { MouseEvent } from "react"
import { focusChat } from "../shortcuts/focusChat"

const INTERACTIVE =
  "a, button, input, textarea, select, summary, label, [role='button'], [role='menuitem'], [contenteditable='true']"

/**
 * A click on the chat's empty space or text puts the cursor in the message
 * box, as moving to the chat does with the keyboard. Clicks on controls, and
 * drags that select text, are left alone.
 */
export function focusChatOnClick(event: MouseEvent) {
  if (
    event.target instanceof Element &&
    event.target.closest(INTERACTIVE) === null &&
    window.getSelection()?.isCollapsed !== false
  )
    focusChat()
}
