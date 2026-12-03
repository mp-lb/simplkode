import { repoTypeTraits, type RepoId } from "@mp-lb/simplcode-app"
import { Folders } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useRepos } from "../../repos/useRepos"
import { DraftSection } from "../draftSetup/DraftSection"
import { suggestedChip } from "../draftSetup/suggestedChip"
import { RepoChip } from "./RepoChip"
import { RepoPicker } from "./RepoPicker"
import type { RepoSelection } from "./RepoSelection"

/**
 * The repos a new chat will work on: each as a chip, an "Add repo" search,
 * and, once there's one that can have worktrees, whether to work in new
 * worktrees (one that can't is used in place). The chips and the toggle
 * are greyed while they're the organizer's suggestion.
 */
export function DraftRepos({
  selection,
  reposSuggested,
  worktreesSuggested,
  onRepoIdsChange,
  onWorktreesChange,
}: {
  selection: RepoSelection
  reposSuggested: boolean
  worktreesSuggested: boolean
  onRepoIdsChange: (repoIds: ReadonlyArray<RepoId>) => void
  onWorktreesChange: (worktrees: boolean) => void
}) {
  const repos = useRepos()
  const byId = new Map(repos.map((repo) => [repo.id, repo]))
  const picked = selection.repoIds.flatMap((id) => byId.get(id) ?? [])
  const canWorktree = picked.some((repo) => repoTypeTraits[repo.type].worktrees)
  const unpicked = repos.filter((repo) => !selection.repoIds.includes(repo.id))

  return (
    <DraftSection
      title="Repos"
      empty={repos.length === 0 ? "No repos added yet" : "No repos"}
      isEmpty={picked.length === 0}
      actions={
        <>
          {unpicked.length > 0 ? (
            <RepoPicker
              repos={unpicked}
              onPick={(repo) =>
                onRepoIdsChange([...selection.repoIds, repo.id])
              }
            />
          ) : null}
          {canWorktree ? (
            <Button
              size="xs"
              variant={selection.worktrees ? "secondary" : "ghost"}
              aria-pressed={selection.worktrees}
              title="Work in a new worktree of each repo, on its own branch"
              className={cn(
                !selection.worktrees && "text-muted-foreground",
                worktreesSuggested && selection.worktrees && suggestedChip
              )}
              onClick={() => onWorktreesChange(!selection.worktrees)}
            >
              <Folders />
              {selection.worktrees ? "In worktrees" : "Use worktrees"}
            </Button>
          ) : null}
        </>
      }
    >
      {picked.map((repo) => (
        <RepoChip
          key={repo.id}
          slug={repo.slug}
          worktree={selection.worktrees && repoTypeTraits[repo.type].worktrees}
          suggested={reposSuggested}
          onRemove={() =>
            onRepoIdsChange(selection.repoIds.filter((id) => id !== repo.id))
          }
        />
      ))}
    </DraftSection>
  )
}
