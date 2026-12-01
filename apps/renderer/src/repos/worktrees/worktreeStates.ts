import type { Worktree } from "@mp-lb/simplcode-app"

/** How each worktree state reads, and the badge it shows with. */
export const worktreeStates: Record<
  Worktree["state"],
  {
    readonly label: string
    readonly variant: "secondary" | "outline" | "destructive"
  }
> = {
  clean: { label: "Clean", variant: "secondary" },
  dirty: { label: "Uncommitted changes", variant: "destructive" },
  missing: { label: "Folder missing", variant: "outline" },
  locked: { label: "Locked", variant: "outline" },
}
