import { type Repo, tagPattern } from "@mp-lb/simplcode-app"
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
import { suggestWorktreeName } from "./suggestWorktreeName"
import { useWorktreeActions } from "./useWorktreeActions"

/**
 * Names and creates a worktree of `repo`, on a new branch of the same name
 * from what the repo has checked out. `onCreated` runs once it exists.
 */
export function NewWorktreeDialog({
  repo,
  onClose,
  onCreated,
}: {
  repo: Repo
  onClose: () => void
  onCreated: () => void
}) {
  const actions = useWorktreeActions(repo.id)
  const [name, setName] = useState(suggestWorktreeName)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const typed = name.trim()
  const invalid = typed !== "" && !tagPattern.test(typed)

  const create = async () => {
    setBusy(true)
    setFailure(null)
    const result = await actions.create(typed)
    setBusy(false)
    if (result.ok) onCreated()
    else setFailure(result.message)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>New worktree of {repo.slug}</DialogTitle>
          <DialogDescription>
            A new branch with this name, from what {repo.slug} has checked out.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (typed !== "" && !invalid && !busy) void create()
          }}
        >
          <div className="flex flex-col gap-1">
            <Input
              autoFocus
              aria-label="Name"
              aria-invalid={invalid}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            {invalid ? (
              <p role="alert" className="text-destructive">
                Use only letters, numbers, underscores and hyphens.
              </p>
            ) : null}
            {failure ? (
              <p role="alert" className="text-destructive">
                {failure}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={typed === "" || invalid || busy}>
              {busy ? "Creating…" : "Create worktree"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
