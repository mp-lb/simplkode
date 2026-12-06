/**
 * Moves keyboard focus to the open chat's message box: the one on screen,
 * as the hidden screen (agents or quick chats) keeps its own.
 */
export function focusChat() {
  const boxes = document.querySelectorAll<HTMLElement>(
    '[data-focus-area="chat"] textarea'
  )

  ;[...boxes].find((box) => box.offsetParent !== null)?.focus()
}
