import { LockKeyhole } from "lucide-react"
import { cn } from "@/lib/utils"
import type { PhoneRemote } from "./PhoneRemote"
import { remoteStatusText } from "./remoteStatusText"
import { useRemoteStatus } from "./useRemoteStatus"

/**
 * A dot for the link to the computers, and what it means unless all's well,
 * when it shows a lock: end-to-end encrypted.
 */
export function ConnectionStatus({ remote }: { remote: PhoneRemote }) {
  const status = useRemoteStatus(remote)

  return (
    <div role="status" className="flex min-w-0 items-center gap-2">
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 rounded-full",
          status === "connected" && "bg-primary",
          status === "connecting" && "animate-pulse bg-muted-foreground",
          (status === "noComputers" || status === "offline") &&
            "bg-muted-foreground",
          (status === "replaced" ||
            status === "unauthorized" ||
            status === "closed" ||
            status === "updateComputer" ||
            status === "updatePhone" ||
            status === "removed") &&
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
      {status === "connected" ? (
        <LockKeyhole
          aria-label="End-to-end encrypted"
          className="size-3 shrink-0 text-muted-foreground"
        />
      ) : null}
    </div>
  )
}
