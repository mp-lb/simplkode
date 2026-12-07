import { cn } from "@/lib/utils"
import type { PhoneRemote } from "./PhoneRemote"
import { remoteStatusText } from "./remoteStatusText"
import { useRemoteStatus } from "./useRemoteStatus"

/** A dot for the link to the computer, and what it means unless all's well. */
export function ConnectionStatus({ remote }: { remote: PhoneRemote }) {
  const status = useRemoteStatus(remote)

  return (
    <div role="status" className="flex min-w-0 items-center gap-2">
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 rounded-full",
          status === "connected" && "bg-primary",
          (status === "connecting" ||
            status === "waiting" ||
            status === "checking") &&
            "animate-pulse bg-muted-foreground",
          (status === "replaced" ||
            status === "unauthorized" ||
            status === "closed" ||
            status === "updateComputer" ||
            status === "updatePhone") &&
            "bg-destructive"
        )}
      />
      <span
        className={cn(
          "truncate text-xs text-muted-foreground",
          status === "connected" && "sr-only"
        )}
      >
        {remoteStatusText[status]}
      </span>
    </div>
  )
}
