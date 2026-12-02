import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { ChevronDown } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * While filtering, a shortcut to the chats that need attention but the
 * filter hides. A row says how many and opens a menu of them; picking one
 * opens it and closes the menu, and the filter stays as it was. The sidebar
 * leaves it out when there are none.
 */
export function FilteredInbox({
  attention,
  onSelect,
}: {
  /** The hidden chats that need attention; never empty. */
  attention: ReadonlyArray<Session>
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
          <span className="flex-1">Needs attention</span>
          <span className="text-sidebar-foreground tabular-nums">
            {attention.length}
          </span>
          <span
            aria-label="Something needs attention"
            className="size-1.5 rounded-full bg-primary"
          />
          <ChevronDown className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          {attention.map((session) => (
            <DropdownMenuItem
              key={session.id}
              onClick={() => onSelect(session.id)}
            >
              <span className="min-w-0 flex-1 truncate">{session.title}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
