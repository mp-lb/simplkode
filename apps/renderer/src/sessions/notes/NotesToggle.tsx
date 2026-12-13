import { useAtom } from "jotai"
import { NotebookPen } from "lucide-react"
import { ActionButton } from "../ActionButton"
import { notesShownAtom } from "./notesShownAtom"

export const NotesToggle = ({ hasNotes }: { hasNotes: boolean }) => {
  const [shown, setShown] = useAtom(notesShownAtom)
  return (
    <ActionButton
      label="Notes"
      expanded={shown}
      onClick={() => setShown(!shown)}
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
