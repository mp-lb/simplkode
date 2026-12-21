import { Laptop } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import type { FleetMember } from "../../fleet/FleetSource"
import { formatAgo } from "../../jobCenter/formatAgo"
import { cn } from "@/lib/utils"

export function RowComputer({
  computer,
  now,
  chip = false,
}: {
  computer: FleetMember
  now: number
  chip?: boolean
}) {
  const online = computer.state.status === "online"

  const label = online
    ? `On ${computer.name}`
    : `On ${computer.name}, last seen ${formatAgo(computer.lastSeen, now)}`

  const props = { title: label, "aria-label": label }
  if (chip)
    return (
      <Badge
        {...props}
        variant="secondary"
        className={cn(!online && "opacity-70")}
      >
        <Laptop />
        {computer.name}
      </Badge>
    )

  return (
    <span
      {...props}
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5",
        !online && "opacity-70"
      )}
    >
      <Laptop className="size-3.5! opacity-70" />
      {computer.name}
    </span>
  )
}
