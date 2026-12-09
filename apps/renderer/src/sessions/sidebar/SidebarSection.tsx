import type { ReactNode } from "react"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { SectionHeading } from "./SectionHeading"

/**
 * A sidebar heading that expands and collapses the sessions under it, with
 * `menu` (if any) on right-click.
 */
export function SidebarSection({
  title,
  count,
  alert = false,
  className,
  collapsed,
  onToggle,
  menu,
  children,
}: {
  title: string
  count: number
  /** Marks the heading while something in it needs the user. */
  alert?: boolean
  className?: string
  collapsed: boolean
  onToggle: () => void
  /** The heading's right-click menu items. */
  menu?: ReactNode
  children: ReactNode
}) {
  const heading = (
    <SectionHeading
      title={title}
      count={count}
      alert={alert}
      open={!collapsed}
      aria-expanded={!collapsed}
      onClick={onToggle}
    />
  )

  return (
    <SidebarGroup className={cn("py-1", className)}>
      {menu ? (
        <ContextMenu>
          <ContextMenuTrigger>{heading}</ContextMenuTrigger>
          <ContextMenuContent className="w-48">{menu}</ContextMenuContent>
        </ContextMenu>
      ) : (
        heading
      )}
      {collapsed ? null : (
        <SidebarGroupContent>
          {/* Spaced so a selected row's corner marks clear its neighbours. */}
          <SidebarMenu className="gap-1">{children}</SidebarMenu>
        </SidebarGroupContent>
      )}
    </SidebarGroup>
  )
}
