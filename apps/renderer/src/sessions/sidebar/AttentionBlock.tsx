import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { SidebarMenu } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

/**
 * Above the filters, while they hide chats that need attention: a row saying
 * how many, which shows or hides those chats under it. Whether it's open is
 * the user's to choose, and remembered: some jump to such chats at once,
 * others don't mind them.
 */
export function AttentionBlock({
  count,
  collapsed,
  onToggle,
  children,
}: {
  count: number
  collapsed: boolean
  onToggle: () => void
  /** The chats' rows. */
  children: ReactNode
}) {
  return (
    <div className="border-b">
      <button
        type="button"
        aria-expanded={!collapsed}
        onClick={onToggle}
        className="flex w-full items-center gap-1.5 px-3 py-1.5 text-left text-xs text-muted-foreground hover:bg-muted/50"
      >
        <span className="flex-1">Needs attention</span>
        <span className="text-sidebar-foreground tabular-nums">{count}</span>
        <span
          aria-label="Something needs attention"
          className="size-1.5 rounded-full bg-primary"
        />
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform",
            collapsed && "-rotate-90"
          )}
        />
      </button>
      {collapsed ? null : (
        <SidebarMenu className="gap-1 px-2 pb-2">{children}</SidebarMenu>
      )}
    </div>
  )
}
