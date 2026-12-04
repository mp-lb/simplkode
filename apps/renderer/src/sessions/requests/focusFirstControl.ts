/** Focuses the first enabled button or input inside `container`, if any. */
export function focusFirstControl(container: Element | null | undefined) {
  container
    ?.querySelector<HTMLElement>("button:not(:disabled), input:not(:disabled)")
    ?.focus()
}
