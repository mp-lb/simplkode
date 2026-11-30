// How close to the bottom still counts as at the bottom, in pixels.
const SLACK = 40

/** Whether a scroll area shows the end of its content. */
export function isAtBottom(viewport: HTMLElement): boolean {
  return (
    viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= SLACK
  )
}
