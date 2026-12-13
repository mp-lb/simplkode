import { NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app"
import { useState } from "react"
import { cn } from "@/lib/utils"
import { NotesMarkdown } from "./NotesMarkdown"

// The count shows once the notes get this close to the limit.
const COUNT_FROM = NOTES_MAX_LENGTH - 100

/**
 * Notes for the user's own reference, in a chat panel or draft header: shown while
 * there are notes or they're being edited. Clicking them edits them;
 * clicking away or Ctrl/⌘+Enter saves, Escape cancels. For a session's
 * notes, or a draft's. Shown as Markdown (NotesMarkdown), edited as text.
 */
export function NotesRow({
  notes,
  editing,
  onEditingChange,
  onSave,
  disabled = false,
  className,
}: {
  notes: string
  editing: boolean
  /** Shows the notes without letting them be edited; links still open. */
  disabled?: boolean
  onEditingChange: (editing: boolean) => void
  /** Called with changed notes only. */
  onSave: (notes: string) => void
  className?: string
}) {
  if (editing)
    return (
      <NotesEditor
        className={className}
        initial={notes}
        onDone={(next) => {
          onEditingChange(false)
          if (next !== null && next !== notes) onSave(next)
        }}
      />
    )

  if (notes === "") return null

  const edit = () => {
    if (!disabled) onEditingChange(true)
  }

  // A div rather than a button, since the notes can hold links.
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      title={disabled ? undefined : "Edit notes"}
      className={cn(
        "w-full border-t px-4 py-2 text-left text-xs break-words text-muted-foreground",
        !disabled && "cursor-text hover:bg-muted/30",
        className
      )}
      onClick={edit}
      onKeyDown={(event) => {
        if (
          event.target === event.currentTarget &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault()
          edit()
        }
      }}
    >
      <NotesMarkdown notes={notes} />
    </div>
  )
}

function NotesEditor({
  initial,
  onDone,
  className,
}: {
  initial: string
  className: string | undefined
  /** The notes to save, or null to cancel. */
  onDone: (notes: string | null) => void
}) {
  const [original] = useState(initial)
  const [text, setText] = useState(original)

  return (
    <div className={cn("flex flex-col gap-1 border-t px-4 py-2", className)}>
      <textarea
        autoFocus
        aria-label="Notes"
        value={text}
        maxLength={NOTES_MAX_LENGTH}
        placeholder="Notes for yourself about this chat"
        className="field-sizing-content max-h-40 min-h-10 w-full resize-none bg-transparent text-xs outline-none placeholder:text-muted-foreground"
        onChange={(event) => setText(event.target.value)}
        onBlur={() => onDone(text === original ? null : text)}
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
            onDone(text === original ? null : text)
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
