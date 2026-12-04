/** Whether the user is part way through typing in a text field. */
export function isTyping(): boolean {
  const active = document.activeElement

  if (
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLInputElement
  )
    return active.value !== ""

  return active instanceof HTMLElement && active.isContentEditable
}
