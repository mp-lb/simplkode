import type { QuickChatProvider } from "@mp-lb/simplcode-app"
import { useMemo } from "react"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"

const none: ReadonlyArray<QuickChatProvider> = []

/** The quick chat providers, their keys and models, live; empty until the server answers. */
export function useQuickChatProviders(): ReadonlyArray<QuickChatProvider> {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.quickChatProviders() : null),
    [connection]
  )

  return useLiveStream<
    ReadonlyArray<QuickChatProvider>,
    ReadonlyArray<QuickChatProvider>
  >(stream, none, (_, providers) => providers)
}
