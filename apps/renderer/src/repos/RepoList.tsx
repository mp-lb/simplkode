import type { Repo } from "@mp-lb/simplcode-app"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { RepoCard } from "./RepoCard"

/** Every repo as a card, each opening its editor on a click, and a button to add one. */
export function RepoList({
  repos,
  onEdit,
  onAdd,
  onNewWorktree,
  onShowWorktrees,
}: {
  repos: ReadonlyArray<Repo>
  onEdit: (repo: Repo) => void
  onAdd: () => void
  onNewWorktree: (repo: Repo) => void
  onShowWorktrees: (repo: Repo) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      {repos.length === 0 ? (
        <p className="text-muted-foreground">No repos yet.</p>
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
