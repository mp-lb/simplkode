import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

/**
 * A sidebar heading that expands and collapses the sessions under it: its
 * title, then on the right the number of sessions and a chevron, as in T3 Code.
 */
export function SidebarSection({
  title,
  count,
  alert = false,
  className,
  collapsed,
  onToggle,
  children,
}: {
  title: string
  count: number
  /** Marks the heading while something in it needs the user. */
  alert?: boolean
  className?: string
  collapsed: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <SidebarGroup className={cn("py-1", className)}>
      <SidebarGroupLabel
        render={<button type="button" />}
        aria-expanded={!collapsed}
        onClick={onToggle}
        className="w-full cursor-pointer gap-1 hover:text-sidebar-foreground"
      >
        {title}
        {alert ? (
          <span
            aria-label="Something here needs attention"
            className="ml-auto size-1.5 rounded-full bg-primary"
          />
        ) : null}
        <span className={cn("tabular-nums", !alert && "ml-auto")}>{count}</span>
        <ChevronDown
          className={cn("transition-transform", collapsed && "-rotate-90")}
        />
      </SidebarGroupLabel>
      {collapsed ? null : (
        <SidebarGroupContent>
          <SidebarMenu>{children}</SidebarMenu>
        </SidebarGroupContent>
      )}
    </SidebarGroup>
  )
}
