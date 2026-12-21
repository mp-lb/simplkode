import {
  DEFAULT_MEMORY_LIMITS,
  type MachineStats,
  type MemoryLimits,
} from "@mp-lb/simplkode-app"
import { ChevronDown, MemoryStick } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { useAppSettings } from "../appSettings/useAppSettings"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { formatBytes } from "./formatBytes"

type Props = {
  memory: NonNullable<MachineStats["memory"]>
  agents: MachineStats["agentMemory"]
}

export function MemoryControl({ memory, agents }: Props) {
  const [open, setOpen] = useState(false)
  const percent = Math.round((memory.usedBytes / memory.totalBytes) * 100)
  const waiting = agents?.waiting ?? 0
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button variant="ghost" size="sm" />}
        className="h-6 gap-1 px-1.5 text-xs font-normal text-muted-foreground tabular-nums [-webkit-app-region:no-drag]"
        aria-label={`Memory: ${percent}%. Agent memory limits${waiting ? `, ${waiting} waiting` : ""}`}
        title={`Memory: ${formatBytes(memory.usedBytes)} of ${formatBytes(memory.totalBytes)} · Manage agent limits`}
      >
        <MemoryStick />
        <span className="min-w-[4ch] text-right">{percent}%</span>
        {waiting > 0 && (
          <span className="text-foreground">{waiting} waiting</span>
        )}
        <ChevronDown className="size-3 opacity-70" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[var(--available-height)] w-88 max-w-[95vw] overflow-y-auto p-4"
      >
        <MemoryPanel
          memory={memory}
          agents={agents}
          close={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  )
}

function MemoryPanel({ memory, agents, close }: Props & { close: () => void }) {
  const settings = useAppSettings()
  const connection = useSessionsConnection()
  const [draft, setDraft] = useState<MemoryLimits | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const saved = settings?.memoryLimits ?? DEFAULT_MEMORY_LIMITS
  const limits = draft ?? saved
  const { usedBytes, totalBytes } = memory

  const usage = (bytes: number) =>
    `${Math.round((100 * bytes) / totalBytes)}% · ${formatBytes(bytes)}`

  const size = (percent: number) => (totalBytes * percent) / 100
  const supported = agents && agents.enforcement !== "unavailable"
  const invalid = limits.throttle !== 100 && limits.throttle >= limits.max

  const risk =
    agents?.usedBytes != null &&
    limits.max < saved.max &&
    size(limits.max) < agents.usedBytes

  const field = (key: keyof MemoryLimits, label: string) => {
    const value = limits[key]

    const sliderValue = Number.isFinite(value)
      ? Math.max(1, Math.min(100, value))
      : saved[key]

    const update = (percent: number) => {
      setError("")
      setDraft({ ...limits, [key]: percent })
    }

    return (
      <div className="grid gap-0.5">
        <label className="flex items-center gap-1">
          <span className="flex-1">{label}</span>
          <Input
            type="number"
            min={1}
            max={100}
            required
            className="h-7 w-16 tabular-nums"
            aria-label={label}
            value={Number.isNaN(value) ? "" : value}
            onChange={(e) => update(e.currentTarget.valueAsNumber)}
          />
          %
          <span className="w-16 text-right text-muted-foreground tabular-nums">
            {value === 100
              ? "Off"
              : Number.isFinite(value)
                ? formatBytes(size(value))
                : "—"}
          </span>
        </label>
        <input
          type="range"
          min={1}
          max={100}
          step={1}
          className="h-5 w-full cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default"
          aria-label={label}
          aria-valuetext={
            sliderValue === 100
              ? "100%, off"
              : `${sliderValue}% of RAM, ${formatBytes(size(sliderValue))}`
          }
          value={sliderValue}
          onChange={(e) => update(e.currentTarget.valueAsNumber)}
        />
      </div>
    )
  }

  return (
    <>
      <PopoverTitle>Memory</PopoverTitle>
      <dl className="grid grid-cols-[1fr_auto] gap-1 tabular-nums [&_dd]:text-right">
        <dt>System usage</dt>
        <dd>{usage(usedBytes)}</dd>
        {agents?.usedBytes != null && (
          <>
            <dt>Agents</dt>
            <dd>{usage(agents.usedBytes)}</dd>
          </>
        )}
        <dt>Available</dt>
        <dd>{formatBytes(totalBytes - usedBytes)}</dd>
      </dl>
      {agents && agents.waiting > 0 && (
        <p role="status">Waiting for memory · {agents.waiting} queued</p>
      )}
      <Separator />
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (!connection || !settings || !agents || invalid || saving) return
          setSaving(true)

          const result = await callSessions(
            connection.app.saveSettings({
              settings: { ...settings, memoryLimits: limits },
            })
          )

          setSaving(false)
          if (result.ok) close()
          else setError(result.message)
        }}
      >
        <fieldset
          disabled={!settings || !agents || saving}
          className="flex flex-col gap-2"
        >
          <legend className="mb-2 font-medium">
            Agent limits on this computer
          </legend>
          <p className="text-muted-foreground">
            Set any limit to 100% to turn it off.
          </p>
          {supported ? (
            <>
              {field("throttle", "Start throttling")}
              {field("max", "Hard limit")}
              <p className="text-muted-foreground">
                Agents share this budget. Reaching the hard limit can stop
                running agents.
              </p>
              {agents.enforcement === "hard-only" && (
                <p>Throttling takes effect only when swap is enabled.</p>
              )}
              {agents.enforcement === "failed" && (
                <p role="alert">
                  System limits failed to apply. Simplkode will retry on launch.
                </p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">
              {agents
                ? "Agent memory limits require Linux with systemd."
                : "Update the server to manage memory."}
            </p>
          )}
          {field("pause", "Pause new launches")}
          <p className="text-muted-foreground">
            New sessions wait while total system usage is at or above this
            level. Running sessions continue.
          </p>
          {invalid && (
            <p role="alert">Throttling must start below the hard limit.</p>
          )}
          {risk && (
            <p role="alert" className="text-destructive">
              Agents already exceed this limit. Applying it may stop them
              immediately.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="mt-1 flex justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDraft(DEFAULT_MEMORY_LIMITS)}
            >
              Reset to defaults
            </Button>
            <Button
              type="submit"
              size="sm"
              variant={risk ? "destructive" : "default"}
              disabled={invalid || !draft || !connection}
            >
              {saving ? "Saving…" : risk ? "Apply lower limit" : "Save"}
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  )
}
