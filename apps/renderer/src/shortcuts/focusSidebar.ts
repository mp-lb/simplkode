/** Moves keyboard focus to the sidebar's list of chats. */
export function focusSidebar() {
  document.querySelector<HTMLElement>('[data-focus-area="sidebar"]')?.focus()
}
