import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session } from "@mp-lb/simplcode-sessions"
import {
  AlarmClock,
  Check,
  CircleAlert,
  Ellipsis,
  LoaderCircle,
  Sun,
  Undo2,
} from "lucide-react"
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

/** One session in the sidebar, with a menu to snooze or settle it. */
export function SessionRow({
  session,
  labels,
  now,
  selected,
  onSelect,
}: {
  session: Session
  labels: SessionLabels | undefined
  now: number
  selected: boolean
  onSelect: () => void
}) {
  const connection = useSessionsConnection()
  const snoozed = isSnoozed(labels, now)
  const settled = labels?.settled === true

  const snooze = (until: Date | null) => {
    if (connection)
      void callSessions(
        connection.app.snooze({
          id: session.id,
          until: until?.toISOString() ?? null,
        })
      )
  }

  const settle = (value: boolean) => {
    if (connection)
      void callSessions(
        connection.app.settle({ id: session.id, settled: value })
      )
  }

  return (
    <SidebarMenuItem data-session-id={session.id}>
      <SidebarMenuButton
        isActive={selected}
        onClick={onSelect}
        // Outlines the selected chat while the sidebar has keyboard focus.
        className="group-focus-within/chats:data-active:ring-1 group-focus-within/chats:data-active:ring-inset"
      >
        <span className="truncate">{session.title}</span>
        <span className="ml-auto flex shrink-0 items-center pr-5 group-hover/menu-item:invisible">
          {snoozed && labels?.snoozedUntil ? (
            <span className="text-muted-foreground">
              {formatWake(labels.snoozedUntil, new Date(now))}
            </span>
          ) : session.status === "running" ? (
            <LoaderCircle aria-label="Running" className="animate-spin" />
          ) : session.status === "waiting" ? (
            <CircleAlert
              aria-label="Waiting for you"
              className="text-amber-600"
            />
          ) : null}
        </span>
      </SidebarMenuButton>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuAction showOnHover aria-label="Session actions" />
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
          {settled ? (
            <DropdownMenuItem onClick={() => settle(false)}>
              <Undo2 />
              Unsettle
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => settle(true)}>
              <Check />
              Settle
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  )
}
