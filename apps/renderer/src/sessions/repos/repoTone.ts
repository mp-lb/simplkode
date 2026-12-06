/**
 * A repo's colour, in the Git screen's CLI palette: sky for its checkout,
 * violet for a worktree. It sets repos apart from tags beside them, and
 * backs up RepoIcon's one folder or stacked folders. `text` colours a repo
 * in a line of text; `chip` adds a faint wash of the colour behind it.
 */
export function repoTone(worktree: boolean): { text: string; chip: string } {
  return worktree
    ? {
        text: "text-violet-600 dark:text-violet-400",
        chip: "bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-400",
      }
    : {
        text: "text-sky-600 dark:text-sky-400",
        chip: "bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-400",
      }
}
