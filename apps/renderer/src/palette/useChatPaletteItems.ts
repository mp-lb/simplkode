import { useAtomValue } from "jotai"
import { useRepos } from "../repos/useRepos"
import { useSessionLabels } from "../sessions/data/useSessionLabels"
import { useSessionList } from "../sessions/data/useSessionList"
import { useDrafts } from "../sessions/drafts/useDrafts"
import { nextWake } from "../sessions/sidebar/nextWake"
import { useNow } from "../sessions/sidebar/useNow"
import { chatPaletteItems } from "./chatPaletteItems"
import { draftPaletteItems } from "./draftPaletteItems"
import { openChatAtom } from "./openChatAtom"
import type { PaletteItem } from "./PaletteItem"
import { useRevealInSidebar } from "./useRevealInSidebar"

/** The palette's chats (archived ones aside) and drafts, once the chats screen can open them. */
export function useChatPaletteItems(): ReadonlyArray<PaletteItem> {
  const open = useAtomValue(openChatAtom)
  const sessions = useSessionList()
  const labels = useSessionLabels()
  const drafts = useDrafts().byId
  const reposById = new Map(useRepos().map((repo) => [repo.id, repo]))
  const reveal = useRevealInSidebar()
  // Refreshed as snoozes end, so "Snoozed" stays right.
  const now = useNow((at) => nextWake(labels, at))

  if (!open) return []

  return [
    ...chatPaletteItems({
      sessions,
      labels,
      reposById,
      now,
      open: open.openChat,
      reveal,
    }),
    ...draftPaletteItems({
      drafts: drafts?.values() ?? [],
      reposById,
      open: open.openDraft,
      reveal,
    }),
  ]
}
