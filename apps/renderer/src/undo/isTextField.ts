/** Whether the element takes typing, so mod+z there could mean undo the typing. */
export function isTextField(element: EventTarget | null) {
  return (
    element instanceof HTMLElement &&
    (element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element.isContentEditable)
  )
}
