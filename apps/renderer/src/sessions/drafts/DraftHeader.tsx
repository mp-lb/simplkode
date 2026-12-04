import { NotebookPen, Pin, PinOff, X } from "lucide-react"
import type { DraftSchedule } from "@mp-lb/simplcode-app"
import { type Ref, useState } from "react"
import { ActionButton } from "../ActionButton"
import { DraftLabelField } from "../draftSetup/DraftLabelField"
import { NotesRow } from "../notes/NotesRow"
import { ScheduleButton } from "../schedules/ScheduleButton"

/** The labels a draft gives the chat it starts. */
export interface DraftLabels {
  readonly tags: ReadonlyArray<string>
  readonly notes: string
  readonly pinned: boolean
}

/**
 * A new chat's heading: its label, edited in place, the buttons for its
 * notes, pin and schedule (and, once it's a draft, to delete it), and its
 * notes below.
 */
export function DraftHeader({
  label,
  labelSuggested,
  organizing,
  labelMissing,
  labelRef,
  onLabelChange,
  notes,
  pinned,
  onChange,
  schedule,
  onScheduleChange,
  onClear,
}: {
  label: string | null
  labelSuggested: boolean
  organizing: boolean
  labelMissing: boolean
  labelRef?: Ref<HTMLInputElement>
  onLabelChange: (label: string) => void
  notes: string
  pinned: boolean
  onChange: (change: Partial<Pick<DraftLabels, "notes" | "pinned">>) => void
  schedule: DraftSchedule | null
  onScheduleChange: (schedule: DraftSchedule | null) => void
  /** Deletes the draft, leaving an empty new chat; absent until it's a draft. */
  onClear?: (() => void) | undefined
}) {
  const [editingNotes, setEditingNotes] = useState(false)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-8 min-w-0 items-center gap-2">
        <DraftLabelField
          label={label}
          suggested={labelSuggested}
          organizing={organizing}
          missing={labelMissing}
          inputRef={labelRef}
          onChange={onLabelChange}
        />
        <div className="flex shrink-0 items-center gap-0.5">
          <ActionButton label="Notes" onClick={() => setEditingNotes(true)}>
            <NotebookPen />
          </ActionButton>
          <ActionButton
            label={pinned ? "Unpin" : "Pin"}
            onClick={() => onChange({ pinned: !pinned })}
          >
            {pinned ? <PinOff /> : <Pin />}
          </ActionButton>
          <ScheduleButton schedule={schedule} onChange={onScheduleChange} />
          {onClear ? (
            <ActionButton label="Delete draft" onClick={onClear}>
              <X />
            </ActionButton>
          ) : null}
        </div>
      </div>
      <NotesRow
        className="rounded-md border px-3"
        notes={notes}
        editing={editingNotes}
        onEditingChange={setEditingNotes}
        onSave={(notes) => onChange({ notes })}
      />
    </div>
  )
}
