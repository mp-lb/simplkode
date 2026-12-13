import {
  draftRef,
  draftTitle,
  type Draft,
  type Repo,
  type RepoId,
} from "@mp-lb/simplkode-app"
import type { PaletteItem } from "./PaletteItem"

/**
 * Every draft of a new chat (scheduled ones too) as a palette item, found
 * by title, then its text, tags and repos, and one an agent created by its
 * ref too. Picking one shows it in the
 * sidebar (`reveal`, by its repos' slugs and tags) and opens it.
 */
export function draftPaletteItems({
  drafts,
  reposById,
  open,
  reveal,
}: {
  drafts: Iterable<Draft>
  reposById: ReadonlyMap<RepoId, Repo>
  open: (id: string) => void
  reveal: (tags: ReadonlyArray<string>) => void
}): ReadonlyArray<PaletteItem> {
  return [...drafts]
    .filter((draft) => draft.sessionId === null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((draft) => {
      const slugs = draft.repoIds.flatMap((id) => reposById.get(id)?.slug ?? [])
      const tags = [...new Set([...slugs, ...draft.tags])]
      const ref = draft.createdBy === null ? null : draftRef(draft.id)
      const kind = draft.schedule ? "Scheduled draft" : "Draft"

      return {
        id: `draft:${draft.id}`,
        title: draftTitle(draft),
        keywords: [...tags, draft.text, ...(ref ? [ref] : [])],
        source: "draft",
        subtitle: ref ? `${kind} · ${ref}` : kind,
        binding: null,
        run: () => {
          reveal(tags)
          open(draft.id)
        },
      }
    })
}
