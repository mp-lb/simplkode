import type { Draft } from "@mp-lb/simplcode-app"
import { type ReactNode, useMemo } from "react"
import { callSessions } from "../../server/callSessions"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { type Drafts, DraftsContext } from "./draftsContext"

/** Follows the app's drafts once, for every composer and the sidebar. */
export function DraftsProvider({ children }: { children: ReactNode }) {
  const connection = useSessionsConnection()

  const stream = useMemo(
    () => (connection ? connection.app.drafts() : null),
    [connection]
  )

  const byId = useLiveStream<
    ReadonlyArray<Draft>,
    ReadonlyMap<string, Draft> | null
  >(stream, null, (_, drafts) => new Map(drafts.map((d) => [d.id, d])))

  const value = useMemo<Drafts>(
    () => ({
      byId,
      save: (id, content) => {
        if (connection)
          void callSessions(connection.app.saveDraft({ id, content }))
      },
      remove: (id) => {
        if (connection) void callSessions(connection.app.deleteDraft({ id }))
      },
    }),
    [byId, connection]
  )

  return <DraftsContext value={value}>{children}</DraftsContext>
}
