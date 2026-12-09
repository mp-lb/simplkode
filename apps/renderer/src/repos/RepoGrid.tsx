import type { Repo, RepoId } from "@mp-lb/simplkode-app"
import { RepoCard } from "./RepoCard"

/**
 * A grid of repo cards, labelled `label`, each wired to the repo actions.
 * Repos in `missing` (not on this machine) offer a clone instead of git, and
 * none offer git when `onGit` is null (the Git integration is off).
 */
export function RepoGrid({
  label,
  repos,
  missing,
  onEdit,
  onNewWorktree,
  onShowWorktrees,
  onClone,
  onGit,
  onPin,
  onWriteConfig,
  onDelete,
}: {
  label: string
  repos: ReadonlyArray<Repo>
  missing: ReadonlySet<RepoId>
  onEdit: (repo: Repo) => void
  onNewWorktree: (repo: Repo) => void
  onShowWorktrees: (repo: Repo) => void
  onClone: (repo: Repo) => void
  onGit: ((repo: Repo) => void) | null
  onPin: (repo: Repo, pinned: boolean) => void
  onWriteConfig: (repo: Repo) => void
  onDelete: (repo: Repo) => void
}) {
  return (
    <ul
      aria-label={label}
      className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3"
    >
      {repos.map((repo) => (
        <li key={repo.id} className="grid">
          <RepoCard
            repo={repo}
            onEdit={() => onEdit(repo)}
            onNewWorktree={() => onNewWorktree(repo)}
            onShowWorktrees={() => onShowWorktrees(repo)}
            onClone={missing.has(repo.id) ? () => onClone(repo) : null}
            onGit={onGit && !missing.has(repo.id) ? () => onGit(repo) : null}
            onPin={(pinned) => onPin(repo, pinned)}
            onWriteConfig={() => onWriteConfig(repo)}
            onDelete={() => onDelete(repo)}
          />
        </li>
      ))}
    </ul>
  )
}
