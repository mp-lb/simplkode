import { useAtom, useSetAtom } from "jotai"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useSessionLabels } from "../data/useSessionLabels"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { deleteTagAtom } from "./deleteTagAtom"

/**
 * Asks before removing a tag from every chat that has it, archived ones
 * included. The tag filter drops it too.
 */
export function DeleteTagDialog() {
  const [tag, setTag] = useAtom(deleteTagAtom)

  return (
    <Dialog
      open={tag !== null}
      onOpenChange={(open) => {
        if (!open) setTag(null)
      }}
    >
      <DialogContent size="sm">
        {tag !== null ? (
          <DeleteConfirm key={tag} tag={tag} onDone={() => setTag(null)} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function DeleteConfirm({ tag, onDone }: { tag: string; onDone: () => void }) {
  const connection = useSessionsConnection()
  const setTagFilter = useSetAtom(tagFilterAtom)
  const labels = useSessionLabels()
  const count = [...labels.values()].filter((l) => l.tags.includes(tag)).length

  const remove = () => {
    if (!connection) return
    void callSessions(connection.app.deleteTag({ tag }))
    setTagFilter((current) => ({
      ...current,
      included: current.included.filter((other) => other !== tag),
      excluded: current.excluded.filter((other) => other !== tag),
    }))

    onDone()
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
        <DialogTitle>Delete tag</DialogTitle>
        <DialogDescription>
          Removes “{tag}” from {count === 1 ? "1 chat" : `${count} chats`},
          archived ones included. The chats themselves stay.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button autoFocus type="submit" variant="destructive">
          Delete
        </Button>
      </DialogFooter>
    </form>
  )
}
