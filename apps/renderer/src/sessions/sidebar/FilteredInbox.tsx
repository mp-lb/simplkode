import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { ChevronDown } from "lucide-react"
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
 * While the tag filter is on, a shortcut to every chat that needs attention
 * and every pinned one, whether the filter shows them or not. A row says how
 * many need attention (with a dot while any do) and opens a menu of them;
 * picking one opens it and closes the menu, and the filter stays as it was.
 */
export function FilteredInbox({
  attention,
  pinned,
  pinnedNeedingAttention,
  onSelect,
}: {
  /** Every chat that needs attention. */
  attention: ReadonlyArray<Session>
  /** Every pinned chat. */
  pinned: ReadonlyArray<Session>
  /** How many pinned chats need attention: they count, though listed as pinned. */
  pinnedNeedingAttention: number
  onSelect: (id: SessionId) => void
}) {
  const needingAttention = attention.length + pinnedNeedingAttention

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
          <span className="flex-1">Needs attention & pinned</span>
          {needingAttention > 0 ? (
            <>
              <span className="text-sidebar-foreground tabular-nums">
                {needingAttention}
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
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          ) : null}
          {attention.length + pinned.length === 0 ? (
            <DropdownMenuLabel>
              Nothing needs attention, and nothing is pinned.
            </DropdownMenuLabel>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
