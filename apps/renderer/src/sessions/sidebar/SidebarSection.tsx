import type { ReactNode } from "react"
import { ChevronRight } from "lucide-react"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

/** A sidebar heading that expands and collapses the sessions under it. */
export function SidebarSection({
  title,
  count,
  collapsed,
  onToggle,
  children,
}: {
  title: string
  count: number
  collapsed: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <SidebarGroup className="py-1">
      <SidebarGroupLabel
        render={<button type="button" />}
        aria-expanded={!collapsed}
        onClick={onToggle}
        className="w-full cursor-pointer gap-1 hover:text-sidebar-foreground"
      >
        <ChevronRight
          className={cn("transition-transform", !collapsed && "rotate-90")}
        />
        {title}
        <span className="ml-auto tabular-nums">{count}</span>
      </SidebarGroupLabel>
      {collapsed ? null : (
        <SidebarGroupContent>
          <SidebarMenu>{children}</SidebarMenu>
        </SidebarGroupContent>
      )}
    </SidebarGroup>
  )
}
