import type { Draft } from "@mp-lb/simplcode-app"
import { Trash2 } from "lucide-react"
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { draftTitle } from "../drafts/draftTitle"
import { useDrafts } from "../drafts/useDrafts"
import { RowTitle } from "./RowTitle"

/** A draft of a new chat in the sidebar, with a button to delete it for good. */
export function DraftRow({
  draft,
  selected,
  onSelect,
  onDeleted,
}: {
  draft: Draft
  selected: boolean
  onSelect: () => void
  /** Called after the draft is deleted, so an open one can be closed. */
  onDeleted: () => void
}) {
  const { remove } = useDrafts()

  return (
    <SidebarMenuItem data-session-id={draft.id}>
      <SidebarMenuButton
        isActive={selected}
        onClick={onSelect}
        // As a chat's row: the selection shows by its background alone.
        className="h-12 focus-visible:ring-0 data-active:font-normal"
      >
        <RowTitle title={draftTitle(draft)} tags={draft.tags} />
      </SidebarMenuButton>
      <SidebarMenuAction
        aria-label="Delete draft"
        onClick={() => {
          remove(draft.id)
          onDeleted()
        }}
        className="opacity-0 group-hover/menu-item:opacity-100 focus-visible:opacity-100"
      >
        <Trash2 />
      </SidebarMenuAction>
    </SidebarMenuItem>
  )
}
