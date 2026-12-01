import type { FoundRepo, FoundRepos, RepoContent } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { FoundRepoRow } from "./FoundRepoRow"
import { useRepoActions } from "./useRepoActions"

/**
 * The repos folder's folders that aren't repos yet: those that can be added
 * first, each with an Add button, and an Add all for them together. When
 * the folder doesn't exist, `onChangeFolder` (if given) offers to change it.
 */
export function FoundRepoList({
  found,
  onChangeFolder,
}: {
  found: FoundRepos | null
  onChangeFolder?: () => void
}) {
  const actions = useRepoActions()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  if (!found) return null

  if (!found.exists)
    return (
      <p className="text-muted-foreground">
        {found.folder} doesn't exist yet.
        {onChangeFolder ? (
          <>
            {" "}
            <Button
              variant="link"
              className="h-auto p-0"
              onClick={onChangeFolder}
            >
              Change the repos folder
            </Button>
          </>
        ) : null}
      </p>
    )

  const addable = found.repos.filter(
    (f): f is FoundRepo & { repo: RepoContent } => f.repo !== null
  )

  const rest = found.repos.filter((f) => f.repo === null)
  if (found.repos.length === 0) return null

  const add = async (repos: ReadonlyArray<RepoContent>) => {
    setBusy(true)
    setFailure(null)

    for (const repo of repos) {
      const result = await actions.save(crypto.randomUUID(), repo)
      if (!result.ok) setFailure(`${repo.slug}: ${result.message}`)
    }

    setBusy(false)
  }

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-muted-foreground">In {found.folder}</h3>
        {addable.length > 1 ? (
          <Button
            size="xs"
            variant="outline"
            disabled={busy}
            onClick={() => void add(addable.map((f) => f.repo))}
          >
            Add all ({addable.length})
          </Button>
        ) : null}
      </div>
      {failure ? (
        <p role="alert" className="text-destructive">
          {failure}
        </p>
      ) : null}
      <ul aria-label={`Folders in ${found.folder}`} className="flex flex-col">
        {[...addable, ...rest].map((f) => (
          <FoundRepoRow
            key={f.name}
            found={f}
            busy={busy}
            onAdd={() => f.repo && void add([f.repo])}
          />
        ))}
      </ul>
    </section>
  )
}
