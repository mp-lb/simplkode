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
      className="flex h-full flex-col bg-muted/20"
    >
      <NotesRow
        panelHeader={(save) => (
          <header className="flex shrink-0 items-center justify-between border-b px-4 py-2">
            <h2 className="text-xs font-medium text-muted-foreground">Notes</h2>
            <Button
              variant="ghost"
              size="xs"
              onClick={save ?? (() => setEditing(id))}
            >
              {save ? "Save" : notes ? "Edit" : "Add notes"}
            </Button>
          </header>
        )}
        className="min-h-0 overflow-y-auto border-t-0 py-4 text-base leading-snug font-medium [overflow-wrap:anywhere] text-foreground [--notes-gap:1.75rem]"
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
