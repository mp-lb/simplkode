import type { FleetState } from "@mp-lb/simplkode-app"
import { cn } from "@/lib/utils"

/** A dot for this computer's link to the relay: lit while it's connected. */
export function RemoteStatusDot({ status }: { status: FleetState["relay"] }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-2 shrink-0 rounded-full",
        status === "off" && "bg-muted-foreground/40",
        status === "connected" && "bg-primary",
        status === "connecting" && "animate-pulse bg-muted-foreground",
        (status === "replaced" ||
          status === "unauthorized" ||
          status === "closed") &&
          "bg-destructive"
      )}
    />
  )
}
