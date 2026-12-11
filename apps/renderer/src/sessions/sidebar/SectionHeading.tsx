import type { ReactElement } from "react"
import { ChevronDown } from "lucide-react"
import { SidebarGroupLabel } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { Pinstripe } from "./Pinstripe"

/**
 * A sidebar section's heading: its title on the left, its count and a
 * chevron on the right, with a pinstripe running between them. It renders as `trigger`, a
 * plain button unless something else (say, a popover trigger) opens it.
 */
export function SectionHeading({
  title,
  count,
  alert = false,
  open,
  trigger = <button type="button" />,
  ...props
}: {
  title: string
  count: number
  /** Marks the heading while something under it needs the user. */
  alert?: boolean
  /** Whether what it opens is showing; turns the chevron. */
  open: boolean
  trigger?: ReactElement
  "aria-expanded"?: boolean
  onClick?: () => void
}) {
  return (
    <SidebarGroupLabel
      render={trigger}
      {...props}
      className="w-full cursor-pointer gap-2 hover:text-sidebar-foreground"
    >
      <span className="flex shrink-0 items-center gap-1">
        {title}
        {alert ? (
          <span
            aria-label="Something here needs attention"
            className="size-1.5 rounded-full bg-primary"
          />
        ) : null}
      </span>
      <Pinstripe />
      <span className="flex shrink-0 items-center gap-1">
        <span className="tabular-nums">{count}</span>
        <ChevronDown
          className={cn(
            "size-3.5 opacity-60 transition-transform",
            !open && "-rotate-90"
          )}
        />
      </span>
    </SidebarGroupLabel>
  )
}
