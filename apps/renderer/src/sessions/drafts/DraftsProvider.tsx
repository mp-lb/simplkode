import type { Draft } from "@mp-lb/simplcode-app"
import { type ReactNode, useMemo, useRef } from "react"
import { callSessions } from "../../server/callSessions"
import { useLiveStream } from "../../server/useLiveStream"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { sortTags } from "../../ordering/sortTags"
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
  >(
    stream,
    null,
    (_, drafts) =>
      new Map(drafts.map((d) => [d.id, { ...d, tags: sortTags(d.tags) }])),
    { resetOnStart: false }
  )

  // A deleted new-chat draft stays deleted: a save still on its way from its
  // composer (say, as it closes) is dropped. Their ids are never reused.
  const deleted = useRef(new Set<string>())

  const value = useMemo<Drafts>(
    () => ({
      byId,
      save: (id, content) => {
        if (connection && !deleted.current.has(id))
          void callSessions(connection.app.saveDraft({ id, content }))
      },
      remove: (id) => {
        if (id.startsWith("draft:")) deleted.current.add(id)
        if (connection) void callSessions(connection.app.deleteDraft({ id }))
      },
      launched: (id) => {
        if (connection)
          void callSessions(connection.app.markDraftLaunched({ id }))
      },
    }),
    [byId, connection]
  )

  return <DraftsContext value={value}>{children}</DraftsContext>
}
