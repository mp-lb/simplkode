import { draftTitle, type Draft } from "@mp-lb/simplkode-app"
import { Pencil, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useDrafts } from "../drafts/useDrafts"
import type { RowRepo } from "./RowRepo"
import { AlertDot } from "./AlertDot"
import { RowTitle } from "./RowTitle"
import { rowCornerMarks } from "./rowCornerMarks"

/**
 * A draft of a new chat in the sidebar, with a button to delete it for
 * good. A scheduled one shows when it's next due, or a warning dot once it
 * has come due; in Needs attention, a pencil sets it apart from sessions.
 */
export function DraftRow({
  draft,
  quickChat,
  repos,
  selected,
  due,
  dueLabel,
  showDraftIcon = false,
  onSelect,
  onDeleted,
}: {
  draft: Draft
  quickChat: boolean
  /** The repos it will work on, as the row shows them. */
  repos: readonly RowRepo[]
  selected: boolean
  /** Whether it's a scheduled draft that has come due. */
  due: boolean
  /** When a scheduled draft that isn't due yet comes due, briefly. */
  dueLabel: string | null
  /** Marks the row as a draft when mixed with sessions (Needs attention). */
  showDraftIcon?: boolean
  onSelect: () => void
  /** Called after the draft is deleted, so an open one can be closed. */
  onDeleted: () => void
}) {
  const { remove } = useDrafts()

  return (
    <SidebarMenuItem
      data-session-id={draft.id}
      className={rowCornerMarks(selected)}
    >
      <SidebarMenuButton
        isActive={selected}
        onClick={onSelect}
        // As a chat's row: the selection shows by its background alone.
        className={cn(
          "h-12 focus-visible:ring-0 data-active:font-normal",
          dueLabel && "pr-20!"
        )}
      >
        <RowTitle
          title={draftTitle(draft)}
          quickChat={quickChat}
          repos={repos}
          tags={draft.tags}
          leading={
            due || showDraftIcon ? (
              <>
                {due ? <AlertDot label="Scheduled draft due" /> : null}
                {showDraftIcon ? (
                  <Pencil
                    aria-label="Draft"
                    className="size-3.5! shrink-0 text-muted-foreground"
                  />
                ) : null}
              </>
            ) : undefined
          }
        />
      </SidebarMenuButton>
      {dueLabel ? (
        <span className="pointer-events-none absolute inset-y-0 right-1 flex items-center pr-1 text-xs text-muted-foreground group-hover/menu-item:hidden">
          {dueLabel}
        </span>
      ) : null}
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
