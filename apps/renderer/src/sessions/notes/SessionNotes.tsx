import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useAtom } from "jotai"
import { Button } from "@/components/ui/button"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useSessionLabels } from "../data/useSessionLabels"
import { NotesRow } from "./NotesRow"
import { notesEditorAtom } from "./notesEditorAtom"

/** A session's notes: read live from session labels. */
export function SessionNotes({ id }: { id: SessionId }) {
  const connection = useSessionsConnection()
  const notes = useSessionLabels().get(id)?.notes ?? ""
  const [editing, setEditing] = useAtom(notesEditorAtom)

  return (
    <aside
      aria-label="Session notes"
      className="h-full overflow-y-auto bg-muted/20"
    >
      <h2 className="px-4 pt-3 text-xs font-medium text-muted-foreground">
        Notes
      </h2>
      {!notes && editing !== id ? (
        <Button
          variant="link"
          size="sm"
          className="px-4"
          onClick={() => setEditing(id)}
        >
          Add notes
        </Button>
      ) : null}
      <NotesRow
        className="border-t-0 text-sm leading-relaxed [overflow-wrap:anywhere] text-foreground"
        notes={notes}
        editing={editing === id}
        onEditingChange={(next) => setEditing(next ? id : null)}
        onSave={(next) => {
          if (connection)
            void callSessions(connection.app.setNotes({ id, notes: next }))
        }}
      />
    </aside>
  )
}
