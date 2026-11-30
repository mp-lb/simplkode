import type { T3Chat } from "@mp-lb/simplcode-app"
import * as Effect from "effect/Effect"
import { useEffect, useState } from "react"
import { useSessionsConnection } from "../../server/useSessionsConnection"

/** T3 Code's importable chats, read each time `open` turns true; null while loading. */
export function useT3Chats(open: boolean): ReadonlyArray<T3Chat> | null {
  const connection = useSessionsConnection()
  const [chats, setChats] = useState<ReadonlyArray<T3Chat> | null>(null)

  useEffect(() => {
    if (!open || !connection) return

    let current = true

    Effect.runPromise(connection.app.t3Chats()).then(
      (found) => {
        if (current) setChats(found)
      },
      () => {
        if (current) setChats([])
      }
    )

    return () => {
      current = false
      setChats(null)
    }
  }, [open, connection])

  return chats
}
