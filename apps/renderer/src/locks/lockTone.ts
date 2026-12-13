/**
 * A lock's colour: green, from the same classic terminal palette as repos
 * (blue for a checkout, magenta for a worktree) and warnings (yellow). `text`
 * colours a lock in a line of text; `chip` adds a faint wash behind it.
 */
export const lockTone = {
  text: "text-green-600 dark:text-green-400",
  chip: "bg-green-500/10 text-green-600 dark:bg-green-400/15 dark:text-green-400",
} as const
