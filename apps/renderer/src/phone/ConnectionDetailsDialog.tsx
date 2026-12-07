import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { PhoneRemote, RemoteLogEntry } from "./PhoneRemote"
import { remoteStatusText } from "./remoteStatusText"
import { useRemoteLog } from "./useRemoteLog"
import { useRemoteStatus } from "./useRemoteStatus"

const time = (at: number) =>
  new Date(at).toLocaleTimeString(undefined, { hour12: false })

const asText = (log: ReadonlyArray<RemoteLogEntry>) =>
  log
    .map((entry) => `${new Date(entry.at).toISOString()} ${entry.text}`)
    .join("\n")

/** What the phone's link is doing, and what happened on it, to debug it. */
export function ConnectionDetailsDialog({
  remote,
  onClose,
}: {
  remote: PhoneRemote
  onClose: () => void
}) {
  const status = useRemoteStatus(remote)
  const log = useRemoteLog(remote)

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connection details</DialogTitle>
          <DialogDescription>
            {remoteStatusText[status]} Relay: {remote.relayUrl}
          </DialogDescription>
        </DialogHeader>
        <ol className="max-h-[50dvh] overflow-y-auto font-mono text-xs">
          {log.map((entry, index) => (
            <li key={index} className="flex gap-2">
              <span className="shrink-0 text-muted-foreground">
                {time(entry.at)}
              </span>
              <span className="break-all">{entry.text}</span>
            </li>
          ))}
        </ol>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => void navigator.clipboard?.writeText(asText(log))}
          >
            Copy
          </Button>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
