import type { Repo } from "@mp-lb/simplcode-app"
import { RepoCard } from "./RepoCard"

/** A grid of repo cards, labelled `label`, each wired to the repo actions. */
export function RepoGrid({
  label,
  repos,
  onEdit,
  onNewWorktree,
  onShowWorktrees,
  onPin,
  onWriteConfig,
  onDelete,
}: {
  label: string
  repos: ReadonlyArray<Repo>
  onEdit: (repo: Repo) => void
  onNewWorktree: (repo: Repo) => void
  onShowWorktrees: (repo: Repo) => void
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
            onPin={(pinned) => onPin(repo, pinned)}
            onWriteConfig={() => onWriteConfig(repo)}
            onDelete={() => onDelete(repo)}
          />
        </li>
      ))}
    </ul>
  )
}
