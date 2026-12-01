import type { Repo } from "@mp-lb/simplcode-app"
import { Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

/** Every repo, each opening its editor on a click, and a button to add one. */
export function RepoList({
  repos,
  onEdit,
  onAdd,
}: {
  repos: ReadonlyArray<Repo>
  onEdit: (repo: Repo) => void
  onAdd: () => void
}) {
  return (
    <div className="flex flex-col gap-3">
      {repos.length === 0 ? (
        <p className="text-muted-foreground">No repos yet.</p>
      ) : (
        <ul aria-label="Repos" className="flex flex-col">
          {repos.map((repo) => (
            <li key={repo.id}>
              <button
                type="button"
                className="flex w-full flex-col gap-1 px-2 py-1.5 text-left hover:bg-muted"
                onClick={() => onEdit(repo)}
              >
                <span className="flex flex-wrap items-center gap-1">
                  <span className="font-medium">{repo.slug}</span>
                  {repo.tags.map((tag) => (
                    <Badge key={tag} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </span>
                <span className="truncate text-muted-foreground">
                  {repo.localPath}
                </span>
              </button>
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
