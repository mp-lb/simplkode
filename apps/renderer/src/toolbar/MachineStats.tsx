import { Cpu, HardDrive, MemoryStick } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { formatBytes } from "./formatBytes"
import { ResourceLimits } from "./ResourceLimits"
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

  const memory = stats.memory

  const percent =
    memory && Math.round((memory.usedBytes / memory.totalBytes) * 100)

  const waiting = stats.agentMemory?.waiting ?? 0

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
      {memory !== null ? (
        <ToolbarStat
          label="Memory"
          reserveWidth="00%"
          value={`${percent}%${waiting ? ` · ${waiting} waiting` : ""}`}
          tooltip={`Memory: ${formatBytes(memory.usedBytes)} of ${formatBytes(memory.totalBytes)}`}
        >
          <MemoryStick />
        </ToolbarStat>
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
      {memory !== null ? (
        <ResourceLimits memory={memory} agents={stats.agentMemory} />
      ) : null}
    </>
  )
}
