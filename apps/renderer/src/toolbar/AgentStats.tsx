import { AlarmClock, Circle, Hourglass, LoaderCircle } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { useLocks } from "../locks/useLocks"
import { useSessionLabels } from "../sessions/data/useSessionLabels"
import { useSessionList } from "../sessions/data/useSessionList"
import { nextWake } from "../sessions/sidebar/nextWake"
import { useNow } from "../sessions/sidebar/useNow"
import { countAgents } from "./countAgents"
import { ToolbarStat } from "./ToolbarStat"

/** After a divider, how many agents are working, waiting, idle and snoozed. */
export function AgentStats() {
  const labels = useSessionLabels()
  const now = useNow((now) => nextWake(labels, now))
  const locks = useLocks()

  const counts = countAgents(
    useSessionList(),
    labels,
    now,
    new Set(locks.flatMap((lock) => lock.queue.map((claim) => claim.sessionId)))
  )

  const { working, workingSubagents } = counts
  const summary = `${working} agent${working === 1 ? "" : "s"} working`

  return (
    <>
      <Separator orientation="vertical" className="mx-1 my-2" />
      <ToolbarStat
        label="Working"
        value={String(working)}
        tooltip={
          workingSubagents
            ? `${summary}, including ${workingSubagents} sub-agent${workingSubagents === 1 ? "" : "s"}`
            : summary
        }
      >
        <LoaderCircle
          className={working ? "motion-safe:animate-spin" : undefined}
        />
      </ToolbarStat>
      <ToolbarStat
        label="Waiting"
        value={String(counts.waiting)}
        tooltip="Waiting on background work or a lock"
      >
        <Hourglass />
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
