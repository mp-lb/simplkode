import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useCallback, useRef, useState } from "react"
import { attachScrollFollow } from "./attachScrollFollow"
import type { FollowChange } from "./FollowChange"
import { scrollMemory } from "./scrollMemory"

// How many follow changes the scroll debug overlay lists.
const KEPT_CHANGES = 5

/**
 * Scroll follow for one chat's transcript: a ref for its content, whether it
 * follows the newest entry (and the latest changes to that, for the scroll
 * debug overlay), and a way back to it. The chat's place is
 * remembered, so coming back finds it where the person left it.
 */
export function useScrollFollow(id: SessionId) {
  const [following, setFollowing] = useState(
    () => scrollMemory.recall(id).follow === "following"
  )

  const [changes, setChanges] = useState<readonly FollowChange[]>([])

  const controls = useRef<ReturnType<typeof attachScrollFollow>>(null)

  const contentRef = useCallback(
    (content: HTMLDivElement | null) => {
      if (!content) return

      const attached = attachScrollFollow({
        content,
        place: scrollMemory.recall(id),
        onFollowChange: (change) => {
          setFollowing(change.following)
          setChanges((kept) => [change, ...kept].slice(0, KEPT_CHANGES))
        },
        onPlaceChange: (place) => scrollMemory.remember(id, place),
      })

      controls.current = attached

      return () => {
        attached?.dispose()
        controls.current = null
      }
    },
    [id]
  )

  const jumpToLatest = useCallback(() => controls.current?.jumpToLatest(), [])

  return { contentRef, following, changes, jumpToLatest }
}
