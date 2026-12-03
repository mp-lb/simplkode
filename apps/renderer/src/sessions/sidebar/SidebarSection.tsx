import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { Pinstripe } from "./Pinstripe"

/**
 * A sidebar heading that expands and collapses the sessions under it. Its
 * title, the number of sessions and a chevron sit centred, with a pinstripe
 * running out to either side.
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
        className="w-full cursor-pointer gap-2 hover:text-sidebar-foreground"
      >
        <Pinstripe />
        <span className="flex shrink-0 items-center gap-1">
          {title}
          {alert ? (
            <span
              aria-label="Something here needs attention"
              className="size-1.5 rounded-full bg-primary"
            />
          ) : null}
          <span className="tabular-nums">{count}</span>
          <ChevronDown
            className={cn("transition-transform", collapsed && "-rotate-90")}
          />
        </span>
        <Pinstripe />
      </SidebarGroupLabel>
      {collapsed ? null : (
        <SidebarGroupContent>
          <SidebarMenu>{children}</SidebarMenu>
        </SidebarGroupContent>
      )}
    </SidebarGroup>
  )
}
