/** A fresh name for a new worktree (and its branch), such as `wt-k3x9`. */
export const suggestWorktreeName = () =>
  `wt-${Math.random().toString(36).slice(2, 6).padEnd(4, "0")}`
