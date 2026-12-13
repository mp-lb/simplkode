import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { CopyButton } from "./CopyButton"

/** One labeled key/value row in the session info modal. */
export function InfoRow({
  label,
  value,
  mono = false,
  copyValue,
}: {
  label: string
  value: ReactNode
  mono?: boolean
  copyValue?: string | undefined
}) {
  return (
    <div className="grid grid-cols-[9rem_minmax(0,1fr)] items-start gap-2 py-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-start justify-between gap-2">
        <div className={cn("break-all", mono && "font-mono")}>{value}</div>
        {copyValue ? (
          <CopyButton value={copyValue} label={`Copy ${label}`} />
        ) : null}
      </dd>
    </div>
  )
}
