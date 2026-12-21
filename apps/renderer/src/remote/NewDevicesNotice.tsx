import type { FleetState } from "@mp-lb/simplkode-app"
import { Button } from "@/components/ui/button"
import { useFleetCalls } from "../fleet/useFleetCalls"

/**
 * Devices that joined the fleet since it was last looked at, so a device
 * nobody expected gets noticed (and removed).
 */
export function NewDevicesNotice({ state }: { state: FleetState }) {
  const { acknowledgeNewDevices } = useFleetCalls()
  if (state.newDevices.length === 0) return null

  return (
    <div className="flex flex-col gap-2 rounded-md border border-primary/40 bg-primary/5 p-2">
      <p>
        New on your network:{" "}
        <span className="font-medium">
          {state.newDevices.map((device) => device.name).join(", ")}
        </span>
        . If you don't recognise one, remove it below.
      </p>
      <Button
        size="xs"
        variant="outline"
        className="self-start"
        onClick={acknowledgeNewDevices}
      >
        Got it
      </Button>
    </div>
  )
}
