import { NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app"
import { type ReactNode, useState } from "react"
import { cn } from "@/lib/utils"
import { NotesMarkdown } from "./NotesMarkdown"

// The count shows once the notes get this close to the limit.
const COUNT_FROM = NOTES_MAX_LENGTH - 100

type PanelHeader = (save?: () => void) => ReactNode

/** The sidebar has an explicit Save action. Draft headers save on blur. */
export function NotesRow({
  notes,
  editing,
  onEditingChange,
  onSave,
  disabled = false,
  panelHeader,
  className,
}: {
  notes: string
  editing: boolean
  /** Shows the notes without letting them be edited; links still open. */
  disabled?: boolean
  onEditingChange: (editing: boolean) => void
  /** Called with changed notes only. */
  onSave: (notes: string) => void
  panelHeader?: PanelHeader
  className?: string
}) {
  if (editing)
    return (
      <NotesEditor
        className={className}
        initial={notes}
        panelHeader={panelHeader}
        onDone={(next) => {
          onEditingChange(false)
          if (next !== null && next !== notes) onSave(next)
        }}
      />
    )

  if (notes === "") return panelHeader?.() ?? null

  const edit = () => {
    if (!disabled) onEditingChange(true)
  }

  // A div rather than a button, since the notes can hold links.
  return (
    <>
      {panelHeader?.()}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        title={disabled || panelHeader ? undefined : "Edit notes"}
        className={cn(
          "w-full border-t px-4 py-2 text-left text-xs break-words text-muted-foreground",
          !disabled && "cursor-text",
          !disabled && !panelHeader && "hover:bg-muted/30",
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
    </>
  )
}

function NotesEditor({
  initial,
  panelHeader,
  onDone,
  className,
}: {
  initial: string
  panelHeader: PanelHeader | undefined
  className: string | undefined
  /** The notes to save, or null to cancel. */
  onDone: (notes: string | null) => void
}) {
  const [original] = useState(initial)
  const [text, setText] = useState(original)

  const save = () => onDone(text === original ? null : text)

  return (
    <>
      {panelHeader?.(save)}
      <div className={cn("flex flex-col gap-1 border-t px-4 py-2", className)}>
        <textarea
          autoFocus
          aria-label="Notes"
          value={text}
          maxLength={NOTES_MAX_LENGTH}
          placeholder="Notes for yourself about this chat"
          className={cn(
            "field-sizing-content min-h-10 w-full resize-none bg-transparent outline-none placeholder:text-muted-foreground",
            !panelHeader && "max-h-40 text-xs"
          )}
          onChange={(event) => setText(event.target.value)}
          onBlur={panelHeader ? undefined : save}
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
              save()
            }
          }}
        />
        {text.length >= COUNT_FROM ? (
          <span className="self-end text-[11px] text-muted-foreground tabular-nums">
            {text.length}/{NOTES_MAX_LENGTH}
          </span>
        ) : null}
      </div>
    </>
  )
}
