import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useSetAtom } from "jotai"
import { NotebookPen } from "lucide-react"
import { ActionButton } from "../ActionButton"
import { notesEditorAtom } from "./notesEditorAtom"
import { useNotesVisibility } from "./useNotesVisibility"

export const NotesToggle = ({ id }: { id: SessionId }) => {
  const { hasNotes, shown, setShown } = useNotesVisibility(id)
  const setEditing = useSetAtom(notesEditorAtom)
  return (
    <ActionButton
      label="Notes"
      expanded={shown}
      onClick={() => {
        if (shown) setEditing((current) => (current === id ? null : current))
        setShown(!shown)
      }}
    >
      <span className="relative">
        <NotebookPen />
        {!shown && hasNotes && (
          <span
            aria-label="Has notes"
            role="img"
            className="absolute -top-1 -right-1 size-1.5 rounded-full bg-primary ring-2 ring-background"
          />
        )}
      </span>
    </ActionButton>
  )
}
