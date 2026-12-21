import type { ComponentProps, ReactNode } from "react"
import { RowLabels } from "./RowLabels"

export function RowTitle({
  title,
  leading,
  ...labels
}: ComponentProps<typeof RowLabels> & {
  title: string
  leading?: ReactNode
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="flex min-w-0 items-center gap-1.5">
        {leading}
        <span className="truncate text-sm font-medium">{title}</span>
      </span>
      <RowLabels {...labels} />
    </span>
  )
}
