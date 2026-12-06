/** Moves keyboard focus to the open chat's message box. */
export function focusChat() {
  document
    .querySelector<HTMLElement>('[data-focus-area="chat"] textarea')
    ?.focus()
}
