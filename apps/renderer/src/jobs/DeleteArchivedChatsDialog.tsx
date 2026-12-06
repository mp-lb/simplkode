import { archivedChatsToDelete } from "@mp-lb/simplcode-app"
import { useAtom } from "jotai"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { useSessionLabels } from "../sessions/data/useSessionLabels"
import { deleteArchivedChatsAtom } from "./deleteArchivedChatsAtom"
import { useJobs } from "./useJobs"

/** What the user types to confirm. */
const CONFIRMATION = "delete"

/**
 * Confirms deleting every archived chat, which can't be undone, by having
 * the user type a word. The deleting runs as a job in Cleaning up.
 */
export function DeleteArchivedChatsDialog() {
  const [open, setOpen] = useAtom(deleteArchivedChatsAtom)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent size="sm">
        {open ? <DeleteConfirm onDone={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function DeleteConfirm({ onDone }: { onDone: () => void }) {
  const connection = useSessionsConnection()
  const labels = useSessionLabels()
  const jobs = useJobs()
  const [typed, setTyped] = useState("")
  const [error, setError] = useState<string | null>(null)
  const count = archivedChatsToDelete(labels.values(), jobs).length
  const cleaning = [...labels.values()].filter((l) => l.archived).length - count
  const confirmed = typed.trim().toLowerCase() === CONFIRMATION

  const remove = () => {
    if (!connection || !confirmed || count === 0) return
    void callSessions(connection.app.deleteArchivedChats()).then((result) => {
      if (result.ok) onDone()
      else setError(result.message)
    })
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        remove()
      }}
    >
      <DialogHeader>
        <DialogTitle>Delete archived chats</DialogTitle>
        <DialogDescription>
          {count === 0
            ? "There are no archived chats to delete."
            : `Deletes ${count === 1 ? "1 archived chat" : `${count} archived chats`} for good: their history and their chat folders. This can't be undone.`}
          {cleaning > 0
            ? ` ${cleaning === 1 ? "1 chat" : `${cleaning} chats`} still cleaning up ${cleaning === 1 ? "stays" : "stay"}.`
            : ""}
        </DialogDescription>
      </DialogHeader>
      {count > 0 ? (
        <label className="flex flex-col gap-2 text-sm">
          <span>
            Type <span className="font-medium">{CONFIRMATION}</span> to confirm
          </span>
          <Input
            autoFocus
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            aria-label={`Type ${CONFIRMATION} to confirm`}
          />
        </label>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="destructive"
          disabled={!confirmed || count === 0}
        >
          Delete
        </Button>
      </DialogFooter>
    </form>
  )
}
