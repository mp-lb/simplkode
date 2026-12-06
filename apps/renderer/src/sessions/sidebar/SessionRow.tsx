import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session } from "@mp-lb/simplcode-sessions"
import { CircleX, Ellipsis, Pencil, TriangleAlert } from "lucide-react"
import type { HTMLAttributes } from "react"
import { cn } from "@/lib/utils"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { AlertDot } from "./AlertDot"
import { formatWake } from "./formatWake"
import { hasWoken } from "./hasWoken"
import { isSnoozed } from "./isSnoozed"
import { isUnread } from "./isUnread"
import type { RowRepo } from "./RowRepo"
import { RowTitle } from "./RowTitle"
import { rowCornerMarks } from "./rowCornerMarks"
import { contextKit, dropdownKit } from "./menuKits"
import { SessionMenuItems } from "./SessionMenuItems"
import { WorkingLoader } from "@/components/WorkingLoader"
import { Spinner } from "@/components/Spinner"

/**
 * One session in the sidebar, with a menu to snooze, pin or archive it.
 */
export function SessionRow({
  session,
  labels,
  repos,
  now,
  selected,
  hasDraft,
  onArchive,
  onSnooze,
  onDuplicate,
  onSelect,
  drag,
}: {
  session: Session
  labels: SessionLabels | undefined
  /** The repos it works on, as the row shows them. */
  repos: readonly RowRepo[]
  now: number
  selected: boolean
  /** Whether a reply is drafted in this chat. */
  hasDraft: boolean
  /** Archives the chat, moving the selection off it first. */
  onArchive: () => void
  /** Snoozes the chat, moving the selection off it first. */
  onSnooze: (until: Date) => void
  /** Opens a new chat with its repos, tags and worktrees. */
  onDuplicate: () => void
  onSelect: () => void
  /** For pinned chats: dragging to reorder, and where a dragged one would land. */
  drag?: {
    readonly props: HTMLAttributes<HTMLLIElement>
    readonly edge: "above" | "below" | null
    readonly dragged: boolean
  }
}) {
  const snoozed = isSnoozed(labels, now)
  const unread = isUnread(session, labels)
  const woken = hasWoken(labels, now)

  const menuItems = (kit: typeof dropdownKit) => (
    <SessionMenuItems
      kit={kit}
      session={session}
      labels={labels}
      now={now}
      onArchive={onArchive}
      onSnooze={onSnooze}
      onDuplicate={onDuplicate}
    />
  )

  return (
    <SidebarMenuItem
      data-session-id={session.id}
      {...drag?.props}
      className={cn(
        rowCornerMarks(selected),
        drag?.dragged && "opacity-50",
        // A line where the dragged chat would land.
        drag?.edge &&
          "after:pointer-events-none after:absolute after:inset-x-2 after:h-0.5 after:bg-primary",
        drag?.edge === "above" && "after:-top-px",
        drag?.edge === "below" && "after:-bottom-px"
      )}
    >
      {/* Right-click anywhere on the row for the same menu as its "…". */}
      <ContextMenu>
        <ContextMenuTrigger
          render={
            <SidebarMenuButton
              isActive={selected}
              onClick={onSelect}
              // The selected chat shows only by its background: no outline (it's
              // also the focused row, so the background shows focus too). Taller
              // than a plain menu row, for its tags under the title.
              className={cn(
                "h-12 focus-visible:ring-0 data-active:font-normal",
                // Room for a snooze's wake time, so the title shortens instead of
                // running under it.
                snoozed && "pr-20!"
              )}
            >
              <RowTitle
                title={session.title}
                repos={repos}
                tags={labels?.tags ?? []}
                leading={
                  <>
                    {/* Needing the user: a warning dot once it's back from a
                  snooze unseen, a dot while it waits on them, a smaller one
                  while its last reply is unread. */}
                    {woken ? (
                      <AlertDot label="Back from snooze" />
                    ) : session.status === "waiting" ? (
                      <span
                        aria-label="Waiting for you"
                        className="size-2 shrink-0 rounded-full bg-primary"
                      />
                    ) : unread ? (
                      <span
                        aria-label="Unread"
                        className="size-1.5 shrink-0 rounded-full bg-primary"
                      />
                    ) : null}
                    {hasDraft ? (
                      <Pencil
                        aria-label="Reply drafted"
                        className="size-3.5! shrink-0 text-muted-foreground"
                      />
                    ) : null}
                  </>
                }
              />
            </SidebarMenuButton>
          }
        />
        <ContextMenuContent className="w-48">
          {menuItems(contextKit)}
        </ContextMenuContent>
      </ContextMenu>
      {
        // In the same place as the row's menu button, which takes its place
        // while the pointer is on the row or the menu is open.
        <span className="pointer-events-none absolute inset-y-0 right-1 flex items-center group-hover/menu-item:hidden group-has-[[aria-expanded=true]]/menu-item:hidden">
          {labels?.cleanup?.state === "failed" ? (
            <TriangleAlert
              aria-label="Couldn't clean up its worktrees"
              className="mx-0.5 size-4 text-destructive"
            />
          ) : labels?.cleanup?.state === "cleaning" ? (
            <Spinner label="Cleaning up" className="mx-0.5 size-4" />
          ) : snoozed && labels?.snoozedUntil ? (
            <span className="pr-1 text-xs text-muted-foreground">
              {formatWake(labels.snoozedUntil, new Date(now))}
            </span>
          ) : session.status === "running" ? (
            <WorkingLoader
              label="Working"
              loaderKey={session.id}
              className="mx-0.5"
            />
          ) : session.status === "failed" ? (
            <CircleX
              aria-label="The last turn failed"
              className="mx-0.5 size-4 text-destructive"
            />
          ) : null}
        </span>
      }
      {
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuAction
                aria-label="Session actions"
                // Shown on hover, not on keyboard focus, so paging through
                // chats keeps each one's status in view.
                className="opacity-0 group-hover/menu-item:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100"
              />
            }
          >
            <Ellipsis />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" className="w-48">
            {menuItems(dropdownKit)}
          </DropdownMenuContent>
        </DropdownMenu>
      }
    </SidebarMenuItem>
  )
}
