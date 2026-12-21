import type { FleetState } from "@mp-lb/simplkode-app"
import { Eye, EyeOff, Laptop, RefreshCw, Smartphone, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useSessionLabels } from "../sessions/data/useSessionLabels"
import { useSessionList } from "../sessions/data/useSessionList"
import { countAgents } from "../toolbar/countAgents"
import { useNow } from "../sessions/sidebar/useNow"
import { cn } from "@/lib/utils"
import { computerStateText } from "../fleet/computerStateText"
import { useFleetView } from "../fleet/useFleetView"
import { useFleetCalls } from "../fleet/useFleetCalls"
import { formatAgo } from "../jobCenter/formatAgo"

/**
 * The account's devices: this computer, the other computers (with how this
 * one reaches each, and trying again), and the phones. Any but this one
 * can be removed: every computer refuses it from then on.
 */
export function FleetMembers({ state }: { state: FleetState }) {
  const { retry, remove } = useFleetCalls()
  const fleet = useFleetView()
  const visibility = fleet?.visibility
  const labels = useSessionLabels()
  const all = useSessionList()
  const sessions = new Map<string, Array<(typeof all)[number]>>()

  for (const session of all) {
    const owner = fleet?.computerOf(session.id)
    if (!owner) continue
    const group = sessions.get(owner)
    if (group) group.push(session)
    else sessions.set(owner, [session])
  }

  const now = useNow((now) => now + 60_000)

  const online =
    1 + state.computers.filter((one) => one.state.status === "online").length

  function workload(id: string) {
    if (visibility?.isHidden(id)) return "Hidden"
    const chats = sessions.get(id)
    if (!chats) return null
    // A lock queue changes waiting vs idle, never the working count.
    const { working } = countAgents(chats, labels, now, new Set())
    return working
      ? `${working} agent${working === 1 ? "" : "s"} working`
      : null
  }

  return (
    <>
      <section className="space-y-2 border-t pt-3">
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Computers</h3>
          <span className="text-muted-foreground">{online} online</span>
        </div>
        <ul className="flex flex-col gap-2">
          <li className="flex items-center gap-2">
            <Laptop className="size-4 shrink-0 text-muted-foreground" />
            <DeviceInfo
              name={state.self.name}
              status="This computer"
              activity={workload(state.self.id)}
            />
          </li>
          {state.computers.map((computer) => (
            <li key={computer.id} className="flex items-center gap-2">
              <Laptop
                className={cn(
                  "size-4 shrink-0",
                  computer.state.status === "online"
                    ? "text-primary"
                    : "text-muted-foreground"
                )}
              />
              <DeviceInfo
                name={computer.name}
                status={computerStateText(computer, now)}
                activity={
                  computer.state.status === "online"
                    ? workload(computer.id)
                    : null
                }
              />
              {computer.state.status === "online" ||
              computer.state.status === "offline" ? null : (
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Try ${computer.name} again`}
                  onClick={() => retry(computer.id)}
                >
                  <RefreshCw />
                </Button>
              )}
              {visibility && (
                <VisibilityButton
                  name={computer.name}
                  hidden={visibility.isHidden(computer.id)}
                  onChange={(hidden) =>
                    visibility.setHidden(computer.id, hidden)
                  }
                />
              )}
              <RemoveButton
                name={computer.name}
                onRemove={() => remove(computer.id)}
              />
            </li>
          ))}
        </ul>
      </section>
      {state.devices.length > 0 && (
        <section className="space-y-2 border-t pt-3">
          <h3 className="font-medium">Mobile devices</h3>
          <ul className="flex flex-col gap-2">
            {state.devices.map((device) => (
              <li key={device.id} className="flex items-center gap-2">
                <Smartphone
                  className={cn(
                    "size-4 shrink-0",
                    device.online ? "text-primary" : "text-muted-foreground"
                  )}
                />
                <DeviceInfo
                  name={device.name}
                  status={
                    device.online
                      ? "Online"
                      : `Seen ${formatAgo(device.lastSeen, now)}`
                  }
                />
                <RemoveButton
                  name={device.name}
                  onRemove={() => remove(device.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function DeviceInfo({
  name,
  status,
  activity,
}: {
  name: string
  status: string
  activity?: string | null
}) {
  return (
    <div className="min-w-0 flex-1">
      <p className="truncate" title={name}>
        {name}
      </p>
      <p className="text-muted-foreground">
        {status}
        {activity && <span className="whitespace-nowrap"> · {activity}</span>}
      </p>
    </div>
  )
}

function VisibilityButton({
  name,
  hidden,
  onChange,
}: {
  name: string
  hidden: boolean
  onChange: (hidden: boolean) => void
}) {
  const label = `${hidden ? "Show" : "Hide"} chats from ${name} on this computer`
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label={label}
      title={label}
      onClick={() => onChange(!hidden)}
    >
      {hidden ? <EyeOff /> : <Eye />}
    </Button>
  )
}

function RemoveButton({
  name,
  onRemove,
}: {
  name: string
  onRemove: () => void
}) {
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label={`Remove ${name}`}
      title={`Remove ${name} from your network`}
      onClick={() => {
        if (window.confirm(`Remove ${name}? It can sign in again later.`))
          onRemove()
      }}
    >
      <X />
    </Button>
  )
}
