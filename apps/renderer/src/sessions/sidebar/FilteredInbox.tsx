import type { Session } from "@mp-lb/simplcode-sessions"
import { useState, type ReactNode } from "react"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { SidebarGroup, SidebarMenu } from "@/components/ui/sidebar"
import { SectionHeading } from "./SectionHeading"

/**
 * While filtering, a shortcut to the chats that need attention but the
 * filter hides. Its heading looks like a section's, and opens the chats over
 * the sidebar as the same rows, at the same width; picking one opens it and
 * closes the list, and the filter stays as it was. The sidebar leaves it out
 * when there are none.
 */
export function FilteredInbox({
  attention,
  renderRow,
}: {
  /** The hidden chats that need attention; never empty. */
  attention: ReadonlyArray<Session>
  /** A chat's row; `close` closes the list, for once it's picked. */
  renderRow: (session: Session, close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)

  return (
    <SidebarGroup className="py-1">
      <Popover open={open} onOpenChange={setOpen}>
        <SectionHeading
          title="Needs attention"
          count={attention.length}
          alert
          open={open}
          trigger={<PopoverTrigger />}
        />
        {/* As wide as the heading, which is as wide as a section's rows. */}
        <PopoverContent
          align="start"
          sideOffset={0}
          className="w-(--anchor-width) bg-background p-0"
        >
          <SidebarMenu>
            {attention.map((session) =>
              renderRow(session, () => setOpen(false))
            )}
          </SidebarMenu>
        </PopoverContent>
      </Popover>
    </SidebarGroup>
  )
}
