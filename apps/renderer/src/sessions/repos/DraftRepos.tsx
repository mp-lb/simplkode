import { type Repo, repoTypeTraits, type RepoId } from "@mp-lb/simplcode-app"
import { useAtomValue } from "jotai"
import { useGitEnabled } from "../../git/useGitEnabled"
import { useRepos } from "../../repos/useRepos"
import { DraftSection } from "../draftSetup/DraftSection"
import { pickerSections } from "../draftSetup/pickerSections"
import { useRecentRepoIds } from "../recents/useRecentRepoIds"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { RepoChip } from "./RepoChip"
import { RepoPicker } from "./RepoPicker"
import type { RepoSelection } from "./RepoSelection"
import { WorktreesCheckbox } from "./WorktreesCheckbox"

const idOf = (repo: Repo) => repo.id

/**
 * The repos a new chat will work on: each as a chip, an "Add repo" search,
 * and, below them once there's one that can have worktrees, a checkbox for
 * whether to work in new worktrees (one that can't is used in place). The
 * chips and the checkbox are greyed while they're the organizer's suggestion.
 * The search offers the repos the sidebar filters by (a repo's slug counts
 * as a tag), then recent ones, then the rest.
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
  const gitEnabled = useGitEnabled()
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
        pickable > 0 ? (
          <RepoPicker
            sections={sections}
            onPick={(repo) => onRepoIdsChange([...selection.repoIds, repo.id])}
          />
        ) : null
      }
      footer={
        canWorktree && gitEnabled ? (
          <WorktreesCheckbox
            checked={selection.worktrees}
            suggested={worktreesSuggested}
            onChange={onWorktreesChange}
          />
        ) : null
      }
    >
      {picked.map((repo) => (
        <RepoChip
          key={repo.id}
          slug={repo.slug}
          emoji={repo.emoji}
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
