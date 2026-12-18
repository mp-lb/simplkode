import { Toolbar } from "@base-ui/react/toolbar"
import { NOTES_MAX_LENGTH, type SessionLabels } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useAtom, useAtomValue } from "jotai"
import { Sun } from "lucide-react"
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
import { useWakeSession } from "./useWakeSession"

/**
 * The shortcut and "More…" open the full set of snooze choices and an optional note.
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
      <DialogContent size="sm" className="flex flex-col">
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

  const wakeSession = useWakeSession()
  const snoozed = isSnoozed(labels, now.getTime())

  // Snoozing again starts from the note the snooze already has.
  const [note, setNote] = useState(() =>
    snoozed ? (labels?.snoozeNote ?? "") : ""
  )

  const snooze = (until: Date) => {
    moveSession?.snooze(id, until, note)
    onDone()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Snooze</DialogTitle>
        <DialogDescription>
          Pick when this chat comes back. A note is optional, and shows on the
          chat once it wakes.
        </DialogDescription>
      </DialogHeader>
      <Toolbar.Root
        aria-label="Snooze options"
        orientation="vertical"
        className="-mx-2 flex max-h-64 min-h-8 flex-col overflow-y-auto px-2"
      >
        {snoozed ? (
          <Toolbar.Button
            render={<Button variant="ghost" />}
            className="shrink-0 justify-start font-normal focus:bg-muted"
            onClick={() => {
              wakeSession(id)
              onDone()
            }}
          >
            <Sun />
            Wake now
          </Toolbar.Button>
        ) : null}
        {moreSnoozeChoices(now).map((choice) => (
          <Toolbar.Button
            key={choice.label}
            render={<Button variant="ghost" />}
            className="shrink-0 justify-between gap-4 font-normal focus:bg-muted"
            onClick={() => snooze(choice.until)}
          >
            <span className="truncate">{choice.label}</span>
            <span className="shrink-0 text-muted-foreground">
              {formatWake(choice.until.toISOString(), now)}
            </span>
          </Toolbar.Button>
        ))}
      </Toolbar.Root>
      <Textarea
        aria-label="Note"
        value={note}
        maxLength={NOTES_MAX_LENGTH}
        placeholder="A note for when it wakes (optional)"
        className="max-h-40 min-h-16 shrink-0 text-sm"
        onChange={(event) => setNote(event.target.value)}
      />
    </>
  )
}
