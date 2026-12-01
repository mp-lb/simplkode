import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { ChevronDown } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * While the tag filter is on, a shortcut to every chat that needs attention,
 * whether the filter shows it or not. A row says how many (with a dot while
 * any do) and opens a menu of them; picking one opens it and closes the
 * menu, and the filter stays as it was.
 */
export function FilteredInbox({
  attention,
  onSelect,
}: {
  /** Every chat that needs attention, pinned ones included. */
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
          {attention.map((session) => (
            <DropdownMenuItem
              key={session.id}
              onClick={() => onSelect(session.id)}
            >
              <span className="min-w-0 flex-1 truncate">{session.title}</span>
            </DropdownMenuItem>
          ))}
          {attention.length === 0 ? (
            <DropdownMenuLabel>Nothing needs attention.</DropdownMenuLabel>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
