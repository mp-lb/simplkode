import { useCallback } from "react"

// How close to the bottom still counts as at the bottom, in pixels.
const SLACK = 40

/**
 * A ref for the growing content of a scroll area: the area starts at the
 * bottom and stays there as the content grows, until the person scrolls up;
 * scrolling back down pins it again.
 */
export function useStickToBottom() {
  return useCallback((content: HTMLDivElement | null) => {
    const viewport = content?.closest<HTMLElement>(
      '[data-slot="scroll-area-viewport"]'
    )

    if (!content || !viewport) return

    let pinned = true

    const toBottom = () => {
      viewport.scrollTop = viewport.scrollHeight
    }

    const onScroll = () => {
      pinned =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <=
        SLACK
    }

    const observer = new ResizeObserver(() => {
      if (pinned) toBottom()
    })

    toBottom()
    viewport.addEventListener("scroll", onScroll, { passive: true })
    observer.observe(content)
    observer.observe(viewport)

    return () => {
      viewport.removeEventListener("scroll", onScroll)
      observer.disconnect()
    }
  }, [])
}
