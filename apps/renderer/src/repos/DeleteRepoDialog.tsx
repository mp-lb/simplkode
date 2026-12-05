import type { Repo } from "@mp-lb/simplcode-app"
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
import { useRepoActions } from "./useRepoActions"

/** Asks before deleting `repo` from Simplcode; its folder stays on disk. */
export function DeleteRepoDialog({
  repo,
  onClose,
}: {
  repo: Repo
  onClose: () => void
}) {
  const actions = useRepoActions()
  const [failure, setFailure] = useState<string | null>(null)

  const remove = async () => {
    const result = await actions.remove(repo.id)
    if (result.ok) onClose()
    else setFailure(result.message)
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent size="sm">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void remove()
          }}
        >
          <DialogHeader>
            <DialogTitle>Delete repo</DialogTitle>
            <DialogDescription>
              Forgets {repo.slug}. Its folder stays on disk.
            </DialogDescription>
          </DialogHeader>
          {failure ? (
            <p role="alert" className="text-destructive">
              {failure}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button autoFocus type="submit" variant="destructive">
              Delete
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
