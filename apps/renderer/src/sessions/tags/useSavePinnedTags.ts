import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"

/** Saves the pinned tags, in order (`setPinnedTags`). */
export function useSavePinnedTags() {
  const connection = useSessionsConnection()

  return (tags: ReadonlyArray<string>) => {
    if (connection)
      void callSessions(connection.app.setPinnedTags({ tags: [...tags] }))
  }
}
