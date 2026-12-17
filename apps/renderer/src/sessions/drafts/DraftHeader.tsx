import type { SessionId } from "@mp-lb/simplkode-sessions"
import { NotebookPen, Pin, PinOff, X } from "lucide-react"
import type { DraftSchedule } from "@mp-lb/simplkode-app"
import { type Ref, useState } from "react"
import { ActionButton } from "../ActionButton"
import { DraftLabelField } from "../draftSetup/DraftLabelField"
import { KindToggle } from "../kind/KindToggle"
import { NotesRow } from "../notes/NotesRow"
import { ScheduleButton } from "../schedules/ScheduleButton"
import { DraftOrigin } from "./DraftOrigin"

/** The labels a draft gives the chat it starts. */
export interface DraftLabels {
  readonly tags: ReadonlyArray<string>
  readonly notes: string
  readonly pinned: boolean
}

/**
 * A new chat's heading: its label, edited in place, the buttons for its
 * notes, pin, schedule and whether it's a quick chat (and, once it's a
 * draft, to delete it), which agent drafted it (if one did) and its notes
 * below. Locked, everything but deleting is disabled.
 */
export function DraftHeader({
  label,
  labelSuggested,
  labelMissing,
  labelRef,
  onLabelChange,
  onLabelSubmit,
  notes,
  pinned,
  onChange,
  schedule,
  onScheduleChange,
  quickChat,
  onQuickChatChange,
  onClear,
  origin = null,
  locked = false,
}: {
  label: string | null
  labelSuggested: boolean
  labelMissing: boolean
  labelRef?: Ref<HTMLInputElement>
  onLabelChange: (label: string) => void
  /** Enter in the label: sends the message, as Enter there would. */
  onLabelSubmit: () => void
  notes: string
  pinned: boolean
  onChange: (change: Partial<Pick<DraftLabels, "notes" | "pinned">>) => void
  schedule: DraftSchedule | null
  onScheduleChange: (schedule: DraftSchedule | null) => void
  /** Whether it's a quick chat rather than an agent. */
  quickChat: boolean
  onQuickChatChange: (quickChat: boolean) => void
  /** Deletes the draft, leaving an empty new chat; absent until it's a draft. */
  onClear?: (() => void) | undefined
  /** The chat whose agent created it and its ref, or null if the user made it. */
  origin?: { createdBy: SessionId; draftRef: string } | null
  /** While a kick-off holds the draft: only deleting stays enabled. */
  locked?: boolean
}) {
  const [editingNotes, setEditingNotes] = useState(false)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-8 min-w-0 items-center gap-2">
        <fieldset disabled={locked} className="contents">
          <DraftLabelField
            label={label}
            suggested={labelSuggested}
            missing={labelMissing}
            noun={quickChat ? "chat" : "agent"}
            inputRef={labelRef}
            onChange={onLabelChange}
            onSubmit={onLabelSubmit}
          />
        </fieldset>
        <div className="flex shrink-0 items-center gap-0.5">
          <fieldset disabled={locked} className="contents">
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
            <KindToggle
              quickChat={quickChat}
              onToggle={() => onQuickChatChange(!quickChat)}
            />
          </fieldset>
          {onClear ? (
            <ActionButton label="Delete draft" onClick={onClear}>
              <X />
            </ActionButton>
          ) : null}
        </div>
      </div>
      {origin ? <DraftOrigin {...origin} /> : null}
      <NotesRow
        className="rounded-md border px-3"
        notes={notes}
        editing={editingNotes}
        disabled={locked}
        onEditingChange={setEditingNotes}
        onSave={(notes) => onChange({ notes })}
      />
    </div>
  )
}
