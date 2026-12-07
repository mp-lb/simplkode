import type { PinnedTags } from "@mp-lb/simplkode-app"
import { useMemo } from "react"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"

const none: PinnedTags = []

/** The tags pinned to the front of the tag filter, in order. */
export function usePinnedTags(): PinnedTags {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.pinnedTags() : null),
    [connection]
  )

  return useLiveStream<PinnedTags, PinnedTags>(stream, none, (_, tags) => tags)
}
