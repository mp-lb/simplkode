import { Laptop } from "lucide-react"
import type { FleetMember } from "../../fleet/FleetSource"
import { formatAgo } from "../../jobCenter/formatAgo"
import { cn } from "@/lib/utils"

/** Which computer a chat is on, and when it was last seen if it's away. */
export function RowComputer({
  computer,
  now,
}: {
  computer: FleetMember
  now: number
}) {
  const online = computer.state.status === "online"

  const label = online
    ? `On ${computer.name}`
    : `On ${computer.name}, last seen ${formatAgo(computer.lastSeen, now)}`

  return (
    <span
      title={label}
      aria-label={label}
      className={cn(
        "flex max-w-24 shrink-0 items-center gap-1 text-xs text-muted-foreground",
        !online && "opacity-70"
      )}
    >
      <Laptop className="size-3 shrink-0" />
      <span className="truncate">{computer.name}</span>
    </span>
  )
}
