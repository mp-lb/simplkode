import { NOTES_MAX_LENGTH } from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useAtom } from "jotai"
import { useState } from "react"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useSessionLabels } from "../data/useSessionLabels"
import { notesEditorAtom } from "./notesEditorAtom"

// The count shows once the notes get this close to the limit.
const COUNT_FROM = NOTES_MAX_LENGTH - 100

/**
 * A session's notes, for the user's own reference: the header's second row,
 * shown while there are notes or they're being edited. Clicking them edits
 * them; clicking away or Ctrl/⌘+Enter saves, Escape cancels.
 */
export function SessionNotes({ id }: { id: SessionId }) {
  const connection = useSessionsConnection()
  const notes = useSessionLabels().get(id)?.notes ?? ""
  const [editing, setEditing] = useAtom(notesEditorAtom)

  if (editing === id)
    return (
      <NotesEditor
        initial={notes}
        onDone={(next) => {
          setEditing(null)
          if (next !== null && next !== notes && connection)
            void callSessions(connection.app.setNotes({ id, notes: next }))
        }}
      />
    )

  if (notes === "") return null

  return (
    <button
      type="button"
      title="Edit notes"
      className="w-full cursor-text border-t px-4 py-2 text-left text-xs whitespace-pre-wrap text-muted-foreground hover:bg-muted/30"
      onClick={() => setEditing(id)}
    >
      {notes}
    </button>
  )
}

function NotesEditor({
  initial,
  onDone,
}: {
  initial: string
  /** The notes to save, or null to cancel. */
  onDone: (notes: string | null) => void
}) {
  const [text, setText] = useState(initial)

  return (
    <div className="flex flex-col gap-1 border-t px-4 py-2">
      <textarea
        autoFocus
        aria-label="Notes"
        value={text}
        maxLength={NOTES_MAX_LENGTH}
        placeholder="Notes for yourself about this chat"
        className="field-sizing-content max-h-40 min-h-10 w-full resize-none bg-transparent text-xs outline-none placeholder:text-muted-foreground"
        onChange={(event) => setText(event.target.value)}
        onBlur={() => onDone(text)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault()
            event.stopPropagation()
            onDone(null)
          } else if (
            event.key === "Enter" &&
            (event.metaKey || event.ctrlKey)
          ) {
            event.preventDefault()
            onDone(text)
          }
        }}
      />
      {text.length >= COUNT_FROM ? (
        <span className="self-end text-[11px] text-muted-foreground tabular-nums">
          {text.length}/{NOTES_MAX_LENGTH}
        </span>
      ) : null}
    </div>
  )
}
