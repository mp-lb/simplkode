import { AlarmClock, Circle, LoaderCircle } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useSessionLabels } from "../sessions/data/useSessionLabels"
import { useSessionList } from "../sessions/data/useSessionList"
import { nextWake } from "../sessions/sidebar/nextWake"
import { useNow } from "../sessions/sidebar/useNow"
import { countAgents } from "./countAgents"

/** After a divider, how many agents are working, idle and snoozed. */
export function AgentStats() {
  const labels = useSessionLabels()
  const now = useNow((now) => nextWake(labels, now))
  const counts = countAgents(useSessionList(), labels, now)

  return (
    <>
      <Separator orientation="vertical" className="mx-1 my-2" />
      <AgentStat label="Working" count={counts.working}>
        <LoaderCircle />
      </AgentStat>
      <AgentStat label="Idle" count={counts.idle}>
        <Circle />
      </AgentStat>
      <AgentStat label="Snoozed" count={counts.snoozed}>
        <AlarmClock />
      </AgentStat>
    </>
  )
}

function AgentStat({
  label,
  count,
  children,
}: {
  label: string
  count: number
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            aria-label={`${count} ${label.toLowerCase()}`}
            className="flex h-6 items-center gap-1 px-1.5 text-xs text-muted-foreground tabular-nums [-webkit-app-region:no-drag] [&_svg]:size-3.5"
          />
        }
      >
        {children}
        {count}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
