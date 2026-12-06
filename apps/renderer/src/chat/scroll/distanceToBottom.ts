/**
 * How far a scroll area sits from the end of its content, in pixels. Pass a
 * content height to measure against that instead of the current one.
 */
export function distanceToBottom(
  viewport: HTMLElement,
  scrollHeight = viewport.scrollHeight
): number {
  return scrollHeight - viewport.scrollTop - viewport.clientHeight
}
