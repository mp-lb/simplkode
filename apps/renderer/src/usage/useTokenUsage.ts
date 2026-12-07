import type { TokenUsage } from "@mp-lb/simplkode-sessions"
import { useMemo } from "react"
import { useLiveStream } from "../server/useLiveStream"
import { useSessionsConnection } from "../server/useSessionsConnection"

/** Tokens agents used today and over the last 7 and 30 days; null until the server reports them. */
export function useTokenUsage(): TokenUsage | null {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.client.tokenUsage() : null),
    [connection]
  )

  return useLiveStream<TokenUsage, TokenUsage | null>(
    stream,
    null,
    (_, next) => next,
    { resetOnStart: false }
  )
}
