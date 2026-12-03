import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useCallback, useRef, useState } from "react"
import { attachScrollFollow } from "./attachScrollFollow"
import { scrollMemory } from "./scrollMemory"

/**
 * Scroll follow for one chat's transcript: a ref for its content, whether it
 * follows the newest entry, and a way back to it. The chat's place is
 * remembered, so coming back finds it where the person left it.
 */
export function useScrollFollow(id: SessionId) {
  const [following, setFollowing] = useState(
    () => scrollMemory.recall(id).follow === "following"
  )

  const controls = useRef<ReturnType<typeof attachScrollFollow>>(null)

  const contentRef = useCallback(
    (content: HTMLDivElement | null) => {
      if (!content) return

      const attached = attachScrollFollow({
        content,
        place: scrollMemory.recall(id),
        onFollowChange: setFollowing,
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

  return { contentRef, following, jumpToLatest }
}
