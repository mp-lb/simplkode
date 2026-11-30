/** Moves keyboard focus to the selected chat in the sidebar, or the sidebar itself when none is. */
export function focusSidebar() {
  const sidebar = document.querySelector<HTMLElement>(
    '[data-focus-area="sidebar"]'
  )

  ;(
    sidebar?.querySelector<HTMLElement>(
      '[data-sidebar="menu-button"][data-active]'
    ) ?? sidebar
  )?.focus()
}
