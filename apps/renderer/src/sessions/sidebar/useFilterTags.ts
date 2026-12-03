import { useMemo } from "react"
import { useRepos } from "../../repos/useRepos"
import { useSessionLabels } from "../data/useSessionLabels"
import { usePinnedTags } from "../tags/usePinnedTags"
import { chatFilterTags } from "./chatFilterTags"
import { countTags, rankTags } from "./rankTags"

/**
 * The tags the filter offers, repos' slugs among them (chatFilterTags):
 * pinned ones first, then repos, then other tags, most used first
 * (rankTags); how many chats in use have each (countTags); which are
 * pinned; and which are repos. A tag only archived chats have doesn't
 * count until one comes back; a pinned one is offered regardless.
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

  return useMemo(() => {
    const reposById = new Map(allRepos.map((repo) => [repo.id, repo]))
    const repos = new Set(allRepos.map((repo) => repo.slug))

    const counts = countTags(labels.values(), now, (label) =>
      chatFilterTags(label, reposById)
    )

    return { tags: rankTags(counts, pinned, repos), counts, pinned, repos }
  }, [labels, now, pinned, allRepos])
}
