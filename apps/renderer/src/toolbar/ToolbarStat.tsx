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
  reserveWidth,
  tooltip,
  children,
}: {
  /** What it is, read out with its value. */
  label: string
  value: string
  reserveWidth?: string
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
        {reserveWidth ? (
          <span className="grid justify-items-end">
            <span
              aria-hidden="true"
              className="invisible col-start-1 row-start-1"
            >
              {reserveWidth}
            </span>
            <span className="col-start-1 row-start-1">{value}</span>
          </span>
        ) : (
          value
        )}
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}
