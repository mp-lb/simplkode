import type { ReactNode } from "react"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { SectionHeading } from "./SectionHeading"

/**
 * A sidebar heading that expands and collapses the sessions under it.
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
      <SectionHeading
        title={title}
        count={count}
        alert={alert}
        open={!collapsed}
        aria-expanded={!collapsed}
        onClick={onToggle}
      />
      {collapsed ? null : (
        <SidebarGroupContent>
          {/* Spaced so a selected row's corner marks clear its neighbours. */}
          <SidebarMenu className="gap-1">{children}</SidebarMenu>
        </SidebarGroupContent>
      )}
    </SidebarGroup>
  )
}
