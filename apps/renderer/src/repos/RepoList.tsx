import type { Repo } from "@mp-lb/simplcode-app"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { RepoCard } from "./RepoCard"

/**
 * Every repo as a card, each opening its editor on a click and its menu on a
 * right-click, and a button to add one. `searching` says `repos` are search
 * results, for when none match.
 */
export function RepoList({
  repos,
  searching,
  onEdit,
  onAdd,
  onNewWorktree,
  onShowWorktrees,
  onPin,
  onWriteConfig,
  onDelete,
}: {
  repos: ReadonlyArray<Repo>
  searching: boolean
  onEdit: (repo: Repo) => void
  onAdd: () => void
  onNewWorktree: (repo: Repo) => void
  onShowWorktrees: (repo: Repo) => void
  onPin: (repo: Repo, pinned: boolean) => void
  onWriteConfig: (repo: Repo) => void
  onDelete: (repo: Repo) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      {repos.length === 0 ? (
        <p className="text-muted-foreground">
          {searching ? "No repos match." : "No repos yet."}
        </p>
      ) : (
        <ul
          aria-label="Repos"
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
      )}
      <Button variant="outline" className="self-start" onClick={onAdd}>
        <Plus />
        Add repo
      </Button>
    </div>
  )
}
