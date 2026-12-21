import type { FleetState } from "@mp-lb/simplkode-app"
import { Eye, EyeOff, Laptop, RefreshCw, Smartphone, X } from "lucide-react"
import { Button } from "@/components/ui/button"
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
  const visibility = useFleetView()?.visibility
  const now = useNow((now) => now + 60_000)

  return (
    <ul className="flex flex-col gap-1">
      <li className="flex items-center gap-2">
        <Laptop className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate">{state.self.name}</span>
        <span className="shrink-0 text-xs text-muted-foreground">
          This computer
        </span>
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
          <span className="min-w-0 flex-1 truncate">{computer.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {computerStateText(computer, now)}
          </span>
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
              onChange={(hidden) => visibility.setHidden(computer.id, hidden)}
            />
          )}
          <RemoveButton
            name={computer.name}
            onRemove={() => remove(computer.id)}
          />
        </li>
      ))}
      {state.devices.map((device) => (
        <li key={device.id} className="flex items-center gap-2">
          <Smartphone
            className={cn(
              "size-4 shrink-0",
              device.online ? "text-primary" : "text-muted-foreground"
            )}
          />
          <span className="min-w-0 flex-1 truncate">{device.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {device.online
              ? "Online"
              : `Seen ${formatAgo(device.lastSeen, now)}`}
          </span>
          <RemoveButton name={device.name} onRemove={() => remove(device.id)} />
        </li>
      ))}
    </ul>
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
      title={`Remove ${name} from your fleet`}
      onClick={() => {
        if (window.confirm(`Remove ${name}? It can sign in again later.`))
          onRemove()
      }}
    >
      <X />
    </Button>
  )
}
