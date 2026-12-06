import type { QuickChatSummary } from "@mp-lb/simplcode-app"
import { useMemo } from "react"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"

/** Every quick chat, most recently updated first, live; null until the server answers. */
export function useQuickChats(): ReadonlyArray<QuickChatSummary> | null {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.quickChats() : null),
    [connection]
  )

  return useLiveStream<
    ReadonlyArray<QuickChatSummary>,
    ReadonlyArray<QuickChatSummary> | null
  >(stream, null, (_, chats) => chats, { resetOnStart: false })
}
