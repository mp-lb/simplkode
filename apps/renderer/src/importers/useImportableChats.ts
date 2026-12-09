import type { ChatImportSource, ImportableChat } from "@mp-lb/simplkode-app"
import { useEffect, useState } from "react"
import { runCall } from "../server/runCall"
import { useSessionsConnection } from "../server/useSessionsConnection"

/** Another app's importable chats, read each time `open` turns true; null while loading. */
export function useImportableChats(
  from: ChatImportSource,
  open: boolean
): ReadonlyArray<ImportableChat> | null {
  const connection = useSessionsConnection()
  const [chats, setChats] = useState<ReadonlyArray<ImportableChat> | null>(null)

  useEffect(() => {
    if (!open || !connection) return

    let current = true

    void runCall(connection.app.importableChats({ from })).then((outcome) => {
      if (current) setChats(outcome._tag === "success" ? outcome.value : [])
    })

    return () => {
      current = false
      setChats(null)
    }
  }, [from, open, connection])

  return chats
}
