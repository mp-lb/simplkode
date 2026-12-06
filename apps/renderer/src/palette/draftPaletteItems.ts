import type { Draft, Repo, RepoId } from "@mp-lb/simplcode-app"
import { PencilLine } from "lucide-react"
import { draftTitle } from "../sessions/drafts/draftTitle"
import type { PaletteItem } from "./PaletteItem"

/**
 * Every draft of a new chat (scheduled ones too) as a palette item, found
 * by title, then its text, tags and repos. Picking one shows it in the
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

      return {
        id: `draft:${draft.id}`,
        title: draftTitle(draft),
        keywords: [...tags, draft.text],
        Icon: PencilLine,
        source: "draft",
        group: "Chats",
        subtitle: draft.schedule ? "Scheduled draft" : "Draft",
        binding: null,
        run: () => {
          reveal(tags)
          open(draft.id)
        },
      }
    })
}
