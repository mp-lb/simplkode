import { NOTES_MAX_LENGTH, type SessionLabels } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useAtom, useAtomValue } from "jotai"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { useSessionLabels } from "../data/useSessionLabels"
import { formatWake } from "../sidebar/formatWake"
import { isSnoozed } from "../sidebar/isSnoozed"
import { moreSnoozeChoices } from "../sidebar/moreSnoozeChoices"
import { moveSessionAtom } from "../sidebar/moveSessionAtom"
import { snoozeDialogAtom } from "./snoozeDialogAtom"

/**
 * The snooze menu's "More…": every length and coming morning, and an
 * optional note to yourself for when the chat wakes.
 */
export function SnoozeDialog() {
  const [id, setId] = useAtom(snoozeDialogAtom)
  const labels = useSessionLabels()

  return (
    <Dialog
      open={id !== null}
      onOpenChange={(open) => {
        if (!open) setId(null)
      }}
    >
      <DialogContent size="sm">
        {id !== null ? (
          <SnoozeForm
            key={id}
            id={id}
            labels={labels.get(id)}
            onDone={() => setId(null)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function SnoozeForm({
  id,
  labels,
  onDone,
}: {
  id: SessionId
  labels: SessionLabels | undefined
  onDone: () => void
}) {
  const moveSession = useAtomValue(moveSessionAtom)
  const [now] = useState(() => new Date())

  // Snoozing again starts from the note the snooze already has.
  const [note, setNote] = useState(() =>
    isSnoozed(labels, now.getTime()) ? (labels?.snoozeNote ?? "") : ""
  )

  const snooze = (until: Date) => {
    moveSession?.snooze(id, until, note)
    onDone()
  }

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Snooze</DialogTitle>
        <DialogDescription>
          Pick when this chat comes back. A note is optional, and shows on the
          chat once it wakes.
        </DialogDescription>
      </DialogHeader>
      <Textarea
        autoFocus
        aria-label="Note"
        value={note}
        maxLength={NOTES_MAX_LENGTH}
        placeholder="A note for when it wakes (optional)"
        className="max-h-40 min-h-16 text-sm"
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="-mx-2 flex max-h-64 flex-col overflow-y-auto px-2">
        {moreSnoozeChoices(now).map((choice) => (
          <Button
            key={choice.label}
            variant="ghost"
            className="shrink-0 justify-between gap-4 font-normal"
            onClick={() => snooze(choice.until)}
          >
            <span className="truncate">{choice.label}</span>
            <span className="shrink-0 text-muted-foreground">
              {formatWake(choice.until.toISOString(), now)}
            </span>
          </Button>
        ))}
      </div>
    </div>
  )
}
