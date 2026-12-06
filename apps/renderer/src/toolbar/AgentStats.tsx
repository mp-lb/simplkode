import { AlarmClock, Circle, LoaderCircle } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { useSessionLabels } from "../sessions/data/useSessionLabels"
import { useSessionList } from "../sessions/data/useSessionList"
import { nextWake } from "../sessions/sidebar/nextWake"
import { useNow } from "../sessions/sidebar/useNow"
import { countAgents } from "./countAgents"
import { ToolbarStat } from "./ToolbarStat"

/** After a divider, how many agents are working, idle and snoozed. */
export function AgentStats() {
  const labels = useSessionLabels()
  const now = useNow((now) => nextWake(labels, now))
  const counts = countAgents(useSessionList(), labels, now)

  return (
    <>
      <Separator orientation="vertical" className="mx-1 my-2" />
      <ToolbarStat
        label="Working"
        value={String(counts.working)}
        tooltip="Working"
      >
        <LoaderCircle />
      </ToolbarStat>
      <ToolbarStat label="Idle" value={String(counts.idle)} tooltip="Idle">
        <Circle />
      </ToolbarStat>
      <ToolbarStat
        label="Snoozed"
        value={String(counts.snoozed)}
        tooltip="Snoozed"
      >
        <AlarmClock />
      </ToolbarStat>
    </>
  )
}
