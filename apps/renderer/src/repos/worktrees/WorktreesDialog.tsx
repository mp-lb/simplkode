import type { Repo } from "@mp-lb/simplcode-app"
import { Plus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useWorktreeActions } from "./useWorktreeActions"
import { useWorktrees } from "./useWorktrees"
import { WorktreeRow } from "./WorktreeRow"

/**
 * `repo`'s worktrees, wherever Git has them, to open or clean up. Only
 * those in the worktrees folder can be removed; removing one keeps its
 * branch.
 */
export function WorktreesDialog({
  repo,
  onClose,
  onNew,
}: {
  repo: Repo
  onClose: () => void
  onNew: () => void
}) {
  const { state, refresh } = useWorktrees(repo.id)
  const actions = useWorktreeActions(repo.id)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const run = async (call: Promise<{ ok: boolean; message?: string }>) => {
    setBusy(true)
    setFailure(null)
    const result = await call
    setBusy(false)
    if (!result.ok) setFailure(result.message ?? null)
    refresh()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Worktrees of {repo.slug}</DialogTitle>
          <DialogDescription>
            Removing a worktree deletes its folder and keeps its branch.
          </DialogDescription>
        </DialogHeader>
        {failure ? (
          <p role="alert" className="text-destructive">
            {failure}
          </p>
        ) : null}
        {state.kind === "loading" ? (
          <p className="text-muted-foreground">Looking for worktrees…</p>
        ) : state.kind === "failed" ? (
          <p role="alert" className="text-destructive">
            {state.message}
          </p>
        ) : state.worktrees.length === 0 ? (
          <p className="text-muted-foreground">No worktrees.</p>
        ) : (
          <ul aria-label="Worktrees" className="flex flex-col divide-y">
            {state.worktrees.map((worktree) => (
              <WorktreeRow
                key={worktree.path}
                worktree={worktree}
                busy={busy}
                onOpen={() => void run(actions.open(worktree.path))}
                onRemove={(force) =>
                  void run(actions.remove(worktree.path, force))
                }
              />
            ))}
          </ul>
        )}
        <Button
          variant="outline"
          className="justify-self-start"
          onClick={onNew}
        >
          <Plus />
          New worktree
        </Button>
      </DialogContent>
    </Dialog>
  )
}
