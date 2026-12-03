import { repoTypeTraits, type RepoId } from "@mp-lb/simplcode-app"
import { useAtomValue } from "jotai"
import { Folders, History } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useRepos } from "../../repos/useRepos"
import { lastReposAtom, type RepoSelection } from "./lastReposAtom"
import { RepoChip } from "./RepoChip"
import { RepoPicker } from "./RepoPicker"

/**
 * The repos a new chat will work on, above its message box: each as a chip,
 * an "Add repo" search, and, once there's one that can have worktrees,
 * whether to work in new worktrees (one that can't is used in place). With
 * none picked, it offers the last chat's repos in one click.
 */
export function DraftRepos({
  selection,
  onChange,
}: {
  selection: RepoSelection
  onChange: (selection: RepoSelection) => void
}) {
  const repos = useRepos()
  const last = useAtomValue(lastReposAtom)
  const byId = new Map(repos.map((repo) => [repo.id, repo]))
  const picked = selection.repoIds.flatMap((id) => byId.get(id) ?? [])
  const canWorktree = picked.some((repo) => repoTypeTraits[repo.type].worktrees)
  const unpicked = repos.filter((repo) => !selection.repoIds.includes(repo.id))

  // Last time's repos that still exist.
  const suggestion = last && {
    ...last,
    repos: last.repoIds.flatMap((id) => byId.get(id) ?? []),
  }

  const setRepoIds = (repoIds: ReadonlyArray<RepoId>) =>
    onChange({ ...selection, repoIds })

  if (repos.length === 0) return null

  return (
    <div className="flex min-h-7 flex-wrap items-center gap-1">
      {picked.map((repo) => (
        <RepoChip
          key={repo.id}
          slug={repo.slug}
          worktree={selection.worktrees && repoTypeTraits[repo.type].worktrees}
          onRemove={() =>
            setRepoIds(selection.repoIds.filter((id) => id !== repo.id))
          }
        />
      ))}
      {picked.length === 0 && suggestion && suggestion.repos.length > 0 ? (
        <Badge
          variant="outline"
          render={<button type="button" />}
          title="Use the repos from your last chat"
          className="cursor-pointer border-dashed text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={() =>
            onChange({
              repoIds: suggestion.repos.map((repo) => repo.id),
              worktrees: suggestion.worktrees,
            })
          }
        >
          <History />
          {suggestion.repos.map((repo) => repo.slug).join(", ")}
          {suggestion.worktrees ? " in worktrees" : ""}
        </Badge>
      ) : null}
      {unpicked.length > 0 ? (
        <RepoPicker
          repos={unpicked}
          onPick={(repo) => setRepoIds([...selection.repoIds, repo.id])}
        />
      ) : null}
      {canWorktree ? (
        <Button
          size="xs"
          variant={selection.worktrees ? "secondary" : "ghost"}
          aria-pressed={selection.worktrees}
          title="Work in a new worktree of each repo, on its own branch"
          className={selection.worktrees ? undefined : "text-muted-foreground"}
          onClick={() =>
            onChange({ ...selection, worktrees: !selection.worktrees })
          }
        >
          <Folders />
          {selection.worktrees ? "In worktrees" : "Use worktrees"}
        </Button>
      ) : null}
    </div>
  )
}
