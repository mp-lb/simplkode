import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session } from "@mp-lb/simplcode-sessions"
import {
  AlarmClock,
  Archive,
  ArchiveRestore,
  CircleAlert,
  CircleX,
  Ellipsis,
  Pencil,
  Pin,
  PinOff,
  Sun,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { formatWake } from "./formatWake"
import { isSnoozed } from "./isSnoozed"
import { snoozeChoices } from "./snoozeChoices"
import { Spinner } from "@/components/Spinner"

/**
 * One session in the sidebar, with a menu to snooze, pin or archive it.
 * While `confirmArchive` is set, the row asks to confirm archiving instead.
 */
export function SessionRow({
  session,
  labels,
  now,
  selected,
  hasDraft,
  onArchive,
  onSelect,
  confirmArchive,
}: {
  session: Session
  labels: SessionLabels | undefined
  now: number
  selected: boolean
  /** Whether a reply is drafted in this chat. */
  hasDraft: boolean
  /** Archives the chat, moving the selection off it first. */
  onArchive: () => void
  onSelect: () => void
  confirmArchive: { onConfirm: () => void; onCancel: () => void } | null
}) {
  const connection = useSessionsConnection()
  const snoozed = isSnoozed(labels, now)
  const archived = labels?.archived === true
  const pinned = labels?.pinnedAt != null

  const snooze = (until: Date | null) => {
    if (connection)
      void callSessions(
        connection.app.snooze({
          id: session.id,
          until: until?.toISOString() ?? null,
        })
      )
  }

  const pin = (value: boolean) => {
    if (connection)
      void callSessions(connection.app.pin({ id: session.id, pinned: value }))
  }

  const archive = (value: boolean) => {
    if (connection)
      void callSessions(
        connection.app.archive({ id: session.id, archived: value })
      )
  }

  return (
    <SidebarMenuItem data-session-id={session.id}>
      <SidebarMenuButton
        isActive={selected}
        onClick={onSelect}
        // The selected chat shows only by its background: no outline (it's
        // also the focused row, so the background shows focus too), and the
        // same weight as other rows, so nothing shifts as the selection moves.
        className={cn(
          "focus-visible:ring-0 data-active:font-normal",
          // Room for a snooze's wake time or the confirm buttons, so the
          // title shortens instead of running under them.
          snoozed && "pr-20!",
          confirmArchive && "pr-38!"
        )}
      >
        {hasDraft ? (
          <Pencil
            aria-label="Reply drafted"
            className="size-3.5! text-muted-foreground"
          />
        ) : null}
        <span className="truncate">{session.title}</span>
      </SidebarMenuButton>
      {confirmArchive ? null : (
        // In the same place as the row's menu button, which takes its place
        // while the pointer is on the row or the menu is open.
        <span className="pointer-events-none absolute inset-y-0 right-1 flex items-center group-hover/menu-item:hidden group-has-[[aria-expanded=true]]/menu-item:hidden">
          {snoozed && labels?.snoozedUntil ? (
            <span className="pr-1 text-xs text-muted-foreground">
              {formatWake(labels.snoozedUntil, new Date(now))}
            </span>
          ) : session.status === "running" ? (
            <Spinner label="Working" className="mx-0.5 size-4" />
          ) : session.status === "waiting" ? (
            <CircleAlert
              aria-label="Waiting for you"
              className="mx-0.5 size-4 text-amber-600"
            />
          ) : session.status === "failed" ? (
            <CircleX
              aria-label="The last turn failed"
              className="mx-0.5 size-4 text-destructive"
            />
          ) : null}
        </span>
      )}
      {confirmArchive ? (
        <div
          data-archive-confirm
          className="absolute inset-y-0 right-1 flex items-center gap-1"
        >
          <Button
            size="xs"
            variant="destructive"
            onClick={confirmArchive.onConfirm}
          >
            Archive <kbd className="font-sans opacity-60">⏎</kbd>
          </Button>
          <Button size="xs" variant="ghost" onClick={confirmArchive.onCancel}>
            Cancel <kbd className="font-sans opacity-60">Esc</kbd>
          </Button>
        </div>
      ) : (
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
            <DropdownMenuGroup>
              <DropdownMenuLabel>Snooze until</DropdownMenuLabel>
              {snoozeChoices.map((choice) => (
                <DropdownMenuItem
                  key={choice.label}
                  onClick={() => snooze(choice.until(new Date()))}
                >
                  <AlarmClock />
                  {choice.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {snoozed ? (
              <DropdownMenuItem onClick={() => snooze(null)}>
                <Sun />
                Wake now
              </DropdownMenuItem>
            ) : null}
            {pinned ? (
              <DropdownMenuItem onClick={() => pin(false)}>
                <PinOff />
                Unpin
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => pin(true)}>
                <Pin />
                Pin
              </DropdownMenuItem>
            )}
            {archived ? (
              <DropdownMenuItem onClick={() => archive(false)}>
                <ArchiveRestore />
                Unarchive
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={onArchive}>
                <Archive />
                Archive
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </SidebarMenuItem>
  )
}
