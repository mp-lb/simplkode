import type { ReactNode } from "react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/** One figure in the toolbar's stats, with an icon and a tooltip saying what it is. */
export function ToolbarStat({
  label,
  value,
  tooltip,
  children,
}: {
  /** What it is, read out with its value. */
  label: string
  value: string
  tooltip: ReactNode
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            aria-label={`${label}: ${value}`}
            className="flex h-6 items-center gap-1 px-1.5 text-xs text-muted-foreground tabular-nums [-webkit-app-region:no-drag] [&_svg]:size-3.5"
          />
        }
      >
        {children}
        {value}
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}
