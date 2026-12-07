import type { Worktree } from "@mp-lb/simplkode-app"
import { FolderOpen, Trash2 } from "lucide-react"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { worktreeStates } from "./worktreeStates"

/**
 * One worktree: its branch, path and state, a button to open its folder,
 * and, for one in the worktrees folder, a button to remove it. A clean or
 * missing one goes at once; one with changes asks first, then forces.
 */
export function WorktreeRow({
  worktree,
  busy,
  onOpen,
  onRemove,
}: {
  worktree: Worktree
  busy: boolean
  onOpen: () => void
  onRemove: (force: boolean) => void
}) {
  const [confirming, setConfirming] = useState(false)
  const state = worktreeStates[worktree.state]

  const removable = worktree.managed && worktree.state !== "locked"

  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span className="font-medium">
            {worktree.branch ?? "Detached HEAD"}
          </span>
          <Badge variant={state.variant}>{state.label}</Badge>
          {worktree.managed ? null : (
            <Badge variant="outline">Not simplkode's</Badge>
          )}
        </span>
        <span className="truncate text-muted-foreground" title={worktree.path}>
          {worktree.path}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {worktree.state === "missing" ? null : (
          <Button size="xs" variant="ghost" onClick={onOpen}>
            <FolderOpen />
            Open
          </Button>
        )}
        {removable ? (
          worktree.state === "dirty" && !confirming ? (
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirming(true)}
            >
              <Trash2 />
              Remove…
            </Button>
          ) : (
            <Button
              size="xs"
              variant={confirming ? "destructive" : "outline"}
              disabled={busy}
              onClick={() => onRemove(confirming)}
            >
              <Trash2 />
              {confirming ? "Discard changes and remove" : "Remove"}
            </Button>
          )
        ) : null}
      </div>
    </li>
  )
}
