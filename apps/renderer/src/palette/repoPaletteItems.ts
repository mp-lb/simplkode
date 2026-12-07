import type { Repo } from "@mp-lb/simplkode-app"
import type { PaletteItem } from "./PaletteItem"

/** Every repo as a palette item, found by its slug; picking one filters the sidebar to its chats. */
export function repoPaletteItems({
  repos,
  showChats,
}: {
  repos: ReadonlyArray<Repo>
  showChats: (slug: string) => void
}): ReadonlyArray<PaletteItem> {
  return repos.map((repo) => ({
    id: `repo:${repo.id}`,
    title: repo.slug,
    keywords: [],
    source: "repo",
    subtitle: "Show its chats",
    binding: null,
    run: () => showChats(repo.slug),
  }))
}
