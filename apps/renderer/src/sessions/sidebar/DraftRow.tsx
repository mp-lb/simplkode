import type { Draft } from "@mp-lb/simplcode-app"
import { Trash2 } from "lucide-react"
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { draftTitle } from "../drafts/draftTitle"
import { useDrafts } from "../drafts/useDrafts"

/** A draft of a new chat in the sidebar, with a button to delete it. */
export function DraftRow({
  draft,
  selected,
  onSelect,
}: {
  draft: Draft
  selected: boolean
  onSelect: () => void
}) {
  const { remove } = useDrafts()

  return (
    <SidebarMenuItem data-session-id={draft.id}>
      <SidebarMenuButton
        isActive={selected}
        onClick={onSelect}
        // As a chat's row: the selection shows by its background alone.
        className="focus-visible:ring-0 data-active:font-normal"
      >
        <span className="truncate">{draftTitle(draft)}</span>
      </SidebarMenuButton>
      <SidebarMenuAction
        aria-label="Delete draft"
        onClick={() => remove(draft.id)}
        className="opacity-0 group-hover/menu-item:opacity-100 focus-visible:opacity-100"
      >
        <Trash2 />
      </SidebarMenuAction>
    </SidebarMenuItem>
  )
}
