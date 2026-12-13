import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session } from "@mp-lb/simplkode-sessions"
import { CircleX, Ellipsis, Pencil } from "lucide-react"
import { useRef, type HTMLAttributes } from "react"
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
import { useChatComputer } from "../../fleet/useChatComputer"
import { sessionActivity } from "./sessionActivity"
import { isSnoozed } from "./isSnoozed"
import { isUnread } from "./isUnread"
import type { RowRepo } from "./RowRepo"
import { RowComputer } from "./RowComputer"
import { RowTitle } from "./RowTitle"
import { rowCornerMarks } from "./rowCornerMarks"
import { contextKit, dropdownKit } from "./menuKits"
import { SessionMenuItems } from "./SessionMenuItems"
import { WorkingLoader } from "@/components/workingLoader/WorkingLoader"
import { sessionLockClaims } from "../../locks/sessionLockClaims"
import { useLocks } from "../../locks/useLocks"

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
  onRename,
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
  /** Opens the chat with its title ready to edit. */
  onRename: () => void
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
  // A chat in line for a lock has ended its turn, but it's woken when it gets the lock.
  const lockClaims = sessionLockClaims(useLocks(), session.id)
  const waitsForLock = lockClaims.some((claim) => claim.place !== null)
  const computer = useChatComputer(session.id)
  const away = computer !== null && computer.state.status !== "online"
  const snoozed = isSnoozed(labels, now)
  const activity = sessionActivity(session.status, waitsForLock)
  const unread = activity === "idle" && isUnread(session, labels)
  const woken = hasWoken(labels, now)

  // Renaming leaves the cursor in the title field, rather than handing it
  // back to the row when the menu closes.
  const renamed = useRef(false)

  const finalFocus = () => {
    const toRow = !renamed.current
    renamed.current = false
    return toRow
  }

  const menuItems = (kit: typeof dropdownKit) => (
    <SessionMenuItems
      kit={kit}
      session={session}
      labels={labels}
      now={now}
      onArchive={onArchive}
      onSnooze={onSnooze}
      onRename={() => {
        renamed.current = true
        onRename()
      }}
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
        // Its computer is away: shown from what was last seen.
        away && "opacity-60",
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
              // than a plain menu row, for its tags and any wait reason.
              className={cn(
                "focus-visible:ring-0 data-active:font-normal",
                session.waitReasons?.length ? "h-auto min-h-12" : "h-12",
                // Room for a snooze's wake time, so the title shortens instead of
                // running under it.
                snoozed && "pr-20!"
              )}
            >
              <RowTitle
                title={session.title}
                waitReasons={session.waitReasons}
                repos={repos}
                tags={labels?.tags ?? []}
                locks={lockClaims}
                leading={
                  <>
                    {/* Needing the user: a warning dot once it's back from a
                  snooze unseen, a bright ringed dot while it waits on input,
                  and a calm one while its last reply is unread. */}
                    {woken ? (
                      <AlertDot label="Back from snooze" />
                    ) : session.status === "waiting" ? (
                      <span
                        aria-label="Waiting for you"
                        className="size-2 shrink-0 rounded-full bg-waiting ring-2 ring-waiting/30"
                      />
                    ) : unread ? (
                      <span
                        aria-label="Unread"
                        className="size-2 shrink-0 rounded-full bg-unread"
                      />
                    ) : null}
                    {computer ? (
                      <RowComputer computer={computer} now={now} />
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
        <ContextMenuContent className="w-48" finalFocus={finalFocus}>
          {menuItems(contextKit)}
        </ContextMenuContent>
      </ContextMenu>
      {
        // In the same place as the row's menu button, which takes its place
        // while the pointer is on the row or the menu is open.
        <span className="pointer-events-none absolute inset-y-0 right-1 flex items-center group-hover/menu-item:hidden group-has-[[aria-expanded=true]]/menu-item:hidden">
          {snoozed && labels?.snoozedUntil ? (
            <span className="pr-1 text-xs text-muted-foreground">
              {formatWake(labels.snoozedUntil, new Date(now))}
            </span>
          ) : activity === "working" ? (
            <WorkingLoader label="Working" className="mx-[3px]" />
          ) : activity === "waiting" ? (
            // Still working, but only waiting, so a calmer animation.
            <WorkingLoader
              label={
                session.status === "background"
                  ? "Waiting on background work"
                  : "Waiting for a lock"
              }
              className="mx-[3px]"
              waiting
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
          <DropdownMenuContent
            side="right"
            align="start"
            className="w-48"
            finalFocus={finalFocus}
          >
            {menuItems(dropdownKit)}
          </DropdownMenuContent>
        </DropdownMenu>
      }
    </SidebarMenuItem>
  )
}
