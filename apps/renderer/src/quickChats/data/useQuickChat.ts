import type { QuickChat, QuickChatId } from "@mp-lb/simplcode-app"
import * as Stream from "effect/Stream"
import { useMemo } from "react"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"

/** A quick chat as it loads: not yet, there, or gone (deleted). */
export type QuickChatState =
  | { readonly type: "loading" }
  | { readonly type: "loaded"; readonly chat: QuickChat }
  | { readonly type: "missing" }

const loading: QuickChatState = { type: "loading" }
const missing: QuickChatState = { type: "missing" }

/** One quick chat with its messages, live, including an answer as it arrives. */
export function useQuickChat(id: QuickChatId): QuickChatState {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () =>
      connection
        ? connection.app.quickChat({ id }).pipe(
            Stream.map(
              (chat): QuickChatState => ({ type: "loaded", chat })
            ),
            // The server ends the stream when the chat is deleted.
            Stream.concat(Stream.make(missing)),
            Stream.catchTag("QuickChatError", (error) =>
              error.reason === "not_found"
                ? Stream.make(missing)
                : Stream.fail(error)
            )
          )
        : null,
    [connection, id]
  )

  return useLiveStream<QuickChatState, QuickChatState>(
    stream,
    loading,
    (_, state) => state,
    { resetOnStart: false }
  )
}
