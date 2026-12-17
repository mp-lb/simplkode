import { Cpu, HardDrive } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { formatBytes } from "./formatBytes"
import { MemoryControl } from "./MemoryControl"
import { ToolbarStat } from "./ToolbarStat"
import { useMachineStats } from "./useMachineStats"

/**
 * After a divider, how busy the machine is (CPU and memory) and how much
 * disk chats take. A figure the server can't read isn't shown, and with
 * none, neither is the divider.
 */
export function MachineStats() {
  const stats = useMachineStats()
  if (
    !stats ||
    (stats.cpuPercent === null &&
      stats.memory === null &&
      stats.storageBytes === null)
  )
    return null

  return (
    <>
      <Separator orientation="vertical" className="mx-1 my-2" />
      {stats.cpuPercent !== null ? (
        <ToolbarStat
          label="CPU"
          reserveWidth="00%"
          value={`${Math.round(stats.cpuPercent)}%`}
          tooltip="CPU in use"
        >
          <Cpu />
        </ToolbarStat>
      ) : null}
      {stats.memory !== null ? (
        <MemoryControl memory={stats.memory} agents={stats.agentMemory} />
      ) : null}
      {stats.storageBytes !== null ? (
        <ToolbarStat
          label="Chat storage"
          value={formatBytes(stats.storageBytes)}
          tooltip="Disk space chats take, with Claude's transcripts"
        >
          <HardDrive />
        </ToolbarStat>
      ) : null}
    </>
  )
}
