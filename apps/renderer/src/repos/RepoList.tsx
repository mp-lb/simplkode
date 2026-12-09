import type { Repo, RepoId } from "@mp-lb/simplkode-app"
import { Download, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { RepoGrid } from "./RepoGrid"
import { ImportReposButton } from "./transfer/ImportReposButton"

/**
 * Every repo as a card, each opening its editor on a click and its menu on a
 * right-click, and a button to add one. Pinned repos get their own section
 * above the rest, split by a divider, then buttons to export the list or
 * import one. `searching` says `repos` are search results, for when none match.
 */
export function RepoList({
  repos,
  searching,
  onAdd,
  onExport,
  onImport,
  ...actions
}: {
  repos: ReadonlyArray<Repo>
  searching: boolean
  missing: ReadonlySet<RepoId>
  onEdit: (repo: Repo) => void
  onAdd: () => void
  onExport: () => void
  onImport: (file: File) => void
  onNewWorktree: (repo: Repo) => void
  onShowWorktrees: (repo: Repo) => void
  onClone: (repo: Repo) => void
  onGit: ((repo: Repo) => void) | null
  onPin: (repo: Repo, pinned: boolean) => void
  onWriteConfig: (repo: Repo) => void
  onDelete: (repo: Repo) => void
}) {
  const pinned = repos.filter((repo) => repo.pinned)
  const others = repos.filter((repo) => !repo.pinned)
  return (
    <div className="flex flex-col gap-3">
      {repos.length === 0 ? (
        <p className="text-muted-foreground">
          {searching ? "No repos match." : "No repos yet."}
        </p>
      ) : (
        <>
          {pinned.length > 0 && (
            <RepoGrid label="Pinned repos" repos={pinned} {...actions} />
          )}
          {pinned.length > 0 && others.length > 0 && <Separator />}
          {others.length > 0 && (
            <RepoGrid label="Repos" repos={others} {...actions} />
          )}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onAdd}>
          <Plus />
          Add repo
        </Button>
        <Button variant="outline" onClick={onExport}>
          <Download />
          Export
        </Button>
        <ImportReposButton onFile={onImport} />
      </div>
    </div>
  )
}
