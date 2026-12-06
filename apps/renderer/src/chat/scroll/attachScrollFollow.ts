import { distanceToBottom } from "./distanceToBottom"
import { nextFollow } from "./nextFollow"
import type { ScrollPlace } from "./ScrollPlace"
import { watchScrollIntent } from "./watchScrollIntent"

type ScrollFollowOptions = {
  /** The growing content inside a scroll area. */
  content: HTMLElement
  /** Where to start: at the bottom, or back where the person left it. */
  place: ScrollPlace
  onFollowChange: (following: boolean) => void
  onPlaceChange: (place: ScrollPlace) => void
}

/**
 * Keeps a scroll area on its newest content while following, and leaves it
 * alone once the person scrolls away, until they come back to the bottom.
 */
export function attachScrollFollow({
  content,
  place,
  onFollowChange,
  onPlaceChange,
}: ScrollFollowOptions) {
  const viewport = content.closest<HTMLElement>(
    '[data-slot="scroll-area-viewport"]'
  )

  const root = viewport?.closest<HTMLElement>('[data-slot="scroll-area"]')

  if (!viewport || !root) return null

  const intent = watchScrollIntent(root)
  let following = place.follow === "following"
  // A released place waits for enough content to scroll back to it.
  let restoring = place.follow === "released" ? place.scrollTop : null
  // The content's height when this last kept up with it. Content can grow
  // between a scroll and its event, before following catches up; measuring
  // against this too keeps that growth from counting as the person leaving.
  let settledHeight = viewport.scrollHeight

  const setFollowing = (next: boolean) => {
    if (next === following) return
    following = next
    onFollowChange(next)
  }

  const toBottom = () => {
    viewport.scrollTop = viewport.scrollHeight
  }

  const restore = (scrollTop: number) => {
    viewport.scrollTop = scrollTop
    const reachable = viewport.scrollHeight - viewport.clientHeight
    if (reachable >= scrollTop) restoring = null
  }

  const onScroll = () => {
    const current = intent.current()

    // Until restored, only the person's own scrolling counts.
    if (restoring !== null) {
      if (current === null) return
      restoring = null
    }

    const distance = Math.min(
      distanceToBottom(viewport),
      distanceToBottom(viewport, settledHeight)
    )

    setFollowing(nextFollow(following, { distance, intent: current }))

    onPlaceChange(
      following
        ? { follow: "following" }
        : { follow: "released", scrollTop: viewport.scrollTop }
    )
  }

  const observer = new ResizeObserver(() => {
    if (restoring !== null) restore(restoring)
    else if (following) toBottom()
    settledHeight = viewport.scrollHeight
  })

  if (restoring !== null) restore(restoring)
  else toBottom()
  viewport.addEventListener("scroll", onScroll, { passive: true })
  observer.observe(content)
  observer.observe(viewport)

  return {
    /** Back to the newest entry, following again. */
    jumpToLatest: () => {
      restoring = null
      setFollowing(true)
      onPlaceChange({ follow: "following" })
      toBottom()
    },
    dispose: () => {
      viewport.removeEventListener("scroll", onScroll)
      observer.disconnect()
      intent.dispose()
    },
  }
}
