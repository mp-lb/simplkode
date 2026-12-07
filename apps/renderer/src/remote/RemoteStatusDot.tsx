import type { RemoteState } from "@mp-lb/simplcode-core"
import { cn } from "@/lib/utils"

/** A dot for remote control's status: lit when a phone is connected. */
export function RemoteStatusDot({ status }: { status: RemoteState["status"] }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-2 shrink-0 rounded-full",
        status === "off" && "bg-muted-foreground/40",
        status === "connected" && "bg-primary",
        (status === "connecting" || status === "waiting") &&
          "bg-muted-foreground",
        status === "connecting" && "animate-pulse",
        (status === "replaced" ||
          status === "unauthorized" ||
          status === "closed") &&
          "bg-destructive"
      )}
    />
  )
}
