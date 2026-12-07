import type { T3Chat } from "@mp-lb/simplkode-app"
import { useEffect, useState } from "react"
import { runCall } from "../../server/runCall"
import { useSessionsConnection } from "../../server/useSessionsConnection"

/** T3 Code's importable chats, read each time `open` turns true; null while loading. */
export function useT3Chats(open: boolean): ReadonlyArray<T3Chat> | null {
  const connection = useSessionsConnection()
  const [chats, setChats] = useState<ReadonlyArray<T3Chat> | null>(null)

  useEffect(() => {
    if (!open || !connection) return

    let current = true

    void runCall(connection.app.t3Chats()).then((outcome) => {
      if (current) setChats(outcome._tag === "success" ? outcome.value : [])
    })

    return () => {
      current = false
      setChats(null)
    }
  }, [open, connection])

  return chats
}
