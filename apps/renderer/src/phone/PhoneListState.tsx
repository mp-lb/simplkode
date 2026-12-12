import { LoaderCircle } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { useSessionsConnectionState } from "../server/useSessionsConnectionState"
import { ConnectionDetailsDialog } from "./ConnectionDetailsDialog"
import type { PhoneRemote } from "./PhoneRemote"
import { remoteStatusText } from "./remoteStatusText"
import { signOut } from "./signOut"
import { useRemoteStatus } from "./useRemoteStatus"

/**
 * In place of the chat list until it arrives: how far along the phone is
 * (reaching the relay, finding the account's computers, loading), or what
 * failed.
 */
export function PhoneListState({ remote }: { remote: PhoneRemote }) {
  const status = useRemoteStatus(remote)
  const { error, retry } = useSessionsConnectionState()
  const [details, setDetails] = useState(false)

  const busy = !error && (status === "connecting" || status === "connected")

  return (
    <div
      role="status"
      className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground"
    >
      {busy ? <LoaderCircle className="size-5 animate-spin" /> : null}
      <p>
        {error
          ? `Couldn't load your chats: ${error}`
          : status === "connected"
            ? "Loading chats…"
            : remoteStatusText[status]}
      </p>
      <div className="flex gap-2">
        {error ? (
          <Button size="sm" onClick={retry}>
            Try again
          </Button>
        ) : null}
        {status === "updatePhone" ? (
          <Button size="sm" onClick={() => location.reload()}>
            Reload
          </Button>
        ) : null}
        {status === "removed" || status === "unauthorized" ? (
          <Button size="sm" onClick={() => signOut(remote)}>
            Sign out
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={() => setDetails(true)}>
          Connection details
        </Button>
      </div>
      {details ? (
        <ConnectionDetailsDialog
          remote={remote}
          onClose={() => setDetails(false)}
        />
      ) : null}
    </div>
  )
}
