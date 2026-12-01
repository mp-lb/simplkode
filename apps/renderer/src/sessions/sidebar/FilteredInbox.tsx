import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { ChevronDown, CircleAlert, Pin } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * While the tag filter is on, a stash of what it leaves out from the top of
 * the sidebar: chats that need attention and pinned ones. A row says how
 * many need attention (with a dot while any do) and opens a menu of them;
 * picking one opens it and closes the menu, and the filter stays as it was.
 */
export function FilteredInbox({
  attention,
  pinned,
  onSelect,
}: {
  /** Chats needing attention that the filter hides. */
  attention: ReadonlyArray<Session>
  /** Pinned chats that the filter hides. */
  pinned: ReadonlyArray<Session>
  onSelect: (id: SessionId) => void
}) {
  return (
    <div className="border-b">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              className="flex w-full items-center gap-1.5 px-3 py-1.5 text-left text-xs text-muted-foreground hover:bg-muted/50 aria-expanded:bg-muted/50"
            />
          }
        >
          <span className="flex-1">Outside this filter</span>
          {attention.length > 0 ? (
            <>
              <span className="text-sidebar-foreground tabular-nums">
                {attention.length}
              </span>
              <span
                aria-label="Something needs attention"
                className="size-1.5 rounded-full bg-primary"
              />
            </>
          ) : null}
          <ChevronDown className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          {attention.length > 0 ? (
            <DropdownMenuGroup>
              <DropdownMenuLabel>Needs attention</DropdownMenuLabel>
              {attention.map((session) => (
                <DropdownMenuItem
                  key={session.id}
                  onClick={() => onSelect(session.id)}
                >
                  <span className="min-w-0 flex-1 truncate">
                    {session.title}
                  </span>
                  {session.status === "waiting" ? (
                    <CircleAlert
                      aria-label="Waiting for you"
                      className="text-amber-600"
                    />
                  ) : (
                    <span
                      aria-label="Unread"
                      className="size-1.5 shrink-0 rounded-full bg-primary"
                    />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          ) : null}
          {attention.length > 0 && pinned.length > 0 ? (
            <DropdownMenuSeparator />
          ) : null}
          {pinned.length > 0 ? (
            <DropdownMenuGroup>
              <DropdownMenuLabel>Pinned</DropdownMenuLabel>
              {pinned.map((session) => (
                <DropdownMenuItem
                  key={session.id}
                  onClick={() => onSelect(session.id)}
                >
                  <span className="min-w-0 flex-1 truncate">
                    {session.title}
                  </span>
                  <Pin aria-label="Pinned" className="text-muted-foreground" />
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          ) : null}
          {attention.length + pinned.length === 0 ? (
            <DropdownMenuLabel>
              Everything that needs attention or is pinned is in view.
            </DropdownMenuLabel>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
