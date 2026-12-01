import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useAtom } from "jotai"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useSessionLabels } from "../data/useSessionLabels"
import { NotesRow } from "./NotesRow"
import { notesEditorAtom } from "./notesEditorAtom"

/** A session's notes: the header's second row (NotesRow), saved on the server. */
export function SessionNotes({ id }: { id: SessionId }) {
  const connection = useSessionsConnection()
  const notes = useSessionLabels().get(id)?.notes ?? ""
  const [editing, setEditing] = useAtom(notesEditorAtom)

  return (
    <NotesRow
      notes={notes}
      editing={editing === id}
      onEditingChange={(next) => setEditing(next ? id : null)}
      onSave={(next) => {
        if (connection)
          void callSessions(connection.app.setNotes({ id, notes: next }))
      }}
    />
  )
}
