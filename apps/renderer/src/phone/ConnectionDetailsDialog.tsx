import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { TrackedCall } from "./callTracker"
import { callSummary } from "./callSummary"
import type { PhoneRemote, RemoteLogEntry } from "./PhoneRemote"
import { remoteStatusText } from "./remoteStatusText"
import { useRemoteCalls } from "./useRemoteCalls"
import { useRemoteLog } from "./useRemoteLog"
import { useRemoteStatus } from "./useRemoteStatus"

const time = (at: number) =>
  new Date(at).toLocaleTimeString(undefined, { hour12: false })

const asText = (
  log: ReadonlyArray<RemoteLogEntry>,
  calls: ReadonlyArray<TrackedCall>
) =>
  [
    ...log.map((entry) => `${new Date(entry.at).toISOString()} ${entry.text}`),
    "",
    "Calls:",
    ...calls.map(
      (call) =>
        `${new Date(call.startedAt).toISOString()} ${call.path} ${call.tag}: ${callSummary(call)}`
    ),
  ].join("\n")

/**
 * What the phone's link is doing, to debug it: what happened on it, and how
 * long each call the clients made took.
 */
export function ConnectionDetailsDialog({
  remote,
  onClose,
}: {
  remote: PhoneRemote
  onClose: () => void
}) {
  const status = useRemoteStatus(remote)
  const log = useRemoteLog(remote)
  const calls = useRemoteCalls(remote)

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
        <Tabs defaultValue="events">
          <TabsList>
            <TabsTrigger value="events">Events</TabsTrigger>
            <TabsTrigger value="calls">Calls</TabsTrigger>
          </TabsList>
          <TabsContent value="events">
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
          </TabsContent>
          <TabsContent value="calls">
            <ol className="flex max-h-[50dvh] flex-col gap-1 overflow-y-auto font-mono text-xs">
              {[...calls].reverse().map((call, index) => (
                <li key={index}>
                  <div className="flex gap-2">
                    <span className="shrink-0 text-muted-foreground">
                      {time(call.startedAt)}
                    </span>
                    <span className="break-all">
                      {call.tag}{" "}
                      <span className="text-muted-foreground">{call.path}</span>
                    </span>
                  </div>
                  <div className="text-muted-foreground">
                    {callSummary(call)}
                  </div>
                </li>
              ))}
            </ol>
          </TabsContent>
        </Tabs>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() =>
              void navigator.clipboard?.writeText(asText(log, calls))
            }
          >
            Copy
          </Button>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
