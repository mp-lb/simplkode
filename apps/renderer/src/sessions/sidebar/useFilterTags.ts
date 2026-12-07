import { useMemo } from "react"
import { useRepos } from "../../repos/useRepos"
import { useSessionLabels } from "../data/useSessionLabels"
import { useDrafts } from "../drafts/useDrafts"
import { isDue } from "../schedules/isDue"
import { usePinnedTags } from "../tags/usePinnedTags"
import { chatFilterTags } from "./chatFilterTags"
import { draftFilterTags } from "./draftFilterTags"
import { countTags, rankTags } from "./rankTags"

/**
 * The tags the filter offers, repos' slugs among them (chatFilterTags,
 * draftFilterTags): pinned ones first, then repos, then other tags, most
 * used first (rankTags); how many chats and open drafts have each
 * (countTags); which are pinned; and which are repos. A tag only archived
 * chats have doesn't count until one comes back; snoozed chats and future
 * scheduled drafts keep their tags offered without counting; a pinned one
 * is offered regardless.
 */
export function useFilterTags(now: number): {
  tags: ReadonlyArray<string>
  counts: ReadonlyMap<string, number>
  pinned: ReadonlyArray<string>
  repos: ReadonlySet<string>
} {
  const labels = useSessionLabels()
  const pinned = usePinnedTags()
  const allRepos = useRepos()
  const { byId: draftsById } = useDrafts()

  return useMemo(() => {
    const reposById = new Map(allRepos.map((repo) => [repo.id, repo]))
    const repos = new Set(allRepos.map((repo) => repo.slug))

    const counts = new Map(
      countTags(labels.values(), now, (label) =>
        chatFilterTags(label, reposById)
      )
    )

    for (const draft of draftsById?.values() ?? []) {
      if (draft.sessionId !== null) continue
      const counted = draft.schedule === null || isDue(draft, now) ? 1 : 0
      for (const tag of draftFilterTags(draft, reposById))
        counts.set(tag, (counts.get(tag) ?? 0) + counted)
    }

    return { tags: rankTags(counts, pinned, repos), counts, pinned, repos }
  }, [labels, now, pinned, allRepos, draftsById])
}
