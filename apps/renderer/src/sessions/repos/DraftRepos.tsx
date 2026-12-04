import { type Repo, repoTypeTraits, type RepoId } from "@mp-lb/simplcode-app"
import { useAtomValue } from "jotai"
import { Folders } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useRepos } from "../../repos/useRepos"
import { DraftSection } from "../draftSetup/DraftSection"
import { pickerSections } from "../draftSetup/pickerSections"
import { suggestedChip } from "../draftSetup/suggestedChip"
import { useRecentRepoIds } from "../recents/useRecentRepoIds"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { RepoChip } from "./RepoChip"
import { RepoPicker } from "./RepoPicker"
import type { RepoSelection } from "./RepoSelection"

const idOf = (repo: Repo) => repo.id

/**
 * The repos a new chat will work on: each as a chip, an "Add repo" search,
 * and, once there's one that can have worktrees, whether to work in new
 * worktrees (one that can't is used in place). The chips and the toggle
 * are greyed while they're the organizer's suggestion. The search offers
 * the repos the sidebar filters by (a repo's slug counts as a tag), then
 * recent ones, then the rest.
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
  // useRepos is in order, so the picked ones are too.
  const picked = repos.filter((repo) => selection.repoIds.includes(repo.id))
  const canWorktree = picked.some((repo) => repoTypeTraits[repo.type].worktrees)
  const filtered = useAtomValue(tagFilterAtom).included
  const recentIds = useRecentRepoIds()

  const sections = pickerSections(
    {
      current: repos.filter((repo) => filtered.includes(repo.slug)),
      // A recent repo since removed has no Repo, so it drops out.
      recent: recentIds.flatMap((id) => repos.find((r) => r.id === id) ?? []),
      all: repos,
    },
    picked,
    idOf
  )

  const pickable =
    sections.current.length + sections.recent.length + sections.rest.length

  return (
    <DraftSection
      title="Repos"
      empty={repos.length === 0 ? "No repos added yet" : "No repos"}
      isEmpty={picked.length === 0}
      actions={
        <>
          {pickable > 0 ? (
            <RepoPicker
              sections={sections}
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
