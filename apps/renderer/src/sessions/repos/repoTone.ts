/**
 * A repo's colour, in the Git screen's CLI palette: sky for its checkout,
 * violet for a worktree. It sets repos apart from tags beside them, and
 * backs up RepoIcon's one folder or stacked folders.
 */
export function repoTone(worktree: boolean): string {
  return worktree
    ? "text-violet-600 dark:text-violet-400"
    : "text-sky-600 dark:text-sky-400"
}
