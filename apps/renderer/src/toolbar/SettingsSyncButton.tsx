import type { FleetState } from "@mp-lb/simplkode-app"
import { RefreshCw } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { AccountSignIn } from "../account/AccountSignIn"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

export function SettingsSyncButton({ state }: { state: FleetState }) {
  const connection = useSessionsConnection()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")

  const online = state.computers.some(
    (computer) => computer.state.status === "online"
  )

  async function sync() {
    if (!connection || busy) return
    setBusy(true)
    setMessage("")
    const result = await callSessions(connection.app.syncSettingsNow())
    setBusy(false)
    if (!result.ok) return setMessage(result.message)
    const { online, synced, outdated } = result.value
    if (!online) return setMessage("No other computers are online.")
    if (synced === online)
      return setMessage("All online computers are up to date.")
    setMessage(
      `Synced with ${synced} of ${online} online computers. ` +
        (outdated
          ? "Update simplkode on older computers and try again."
          : "Check your connection and try again.")
    )
  }

  return (
    <Popover
      onOpenChange={(open) => {
        if (open && !busy) setMessage("")
      }}
    >
      <PopoverTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Settings sync"
            title="Settings sync"
            className="[-webkit-app-region:no-drag]"
          />
        }
      >
        <RefreshCw className={busy ? "motion-safe:animate-spin" : undefined} />
      </PopoverTrigger>
      <PopoverContent align="end">
        <PopoverTitle>Settings sync</PopoverTitle>
        {state.account.user ? (
          <>
            <p className="text-muted-foreground">
              Pinned tags and organizer instructions save locally and sync with
              your online computers after about a minute. The latest change to
              each wins.
            </p>
            <p>
              {state.lastSettingsSync
                ? `Last synced ${new Date(state.lastSettingsSync).toLocaleString()}`
                : "Never synced"}
            </p>
            <div role="status" className="empty:hidden">
              {busy
                ? "Syncing…"
                : !online
                  ? "Open simplkode on another computer signed in to this account to sync."
                  : message}
            </div>
            <Button
              size="sm"
              className="self-start"
              disabled={!online || !connection || busy}
              onClick={sync}
            >
              Sync now
            </Button>
          </>
        ) : (
          <AccountSignIn
            state={state.account}
            reason="Sign in to sync pinned tags and organizer instructions across your computers."
          />
        )}
      </PopoverContent>
    </Popover>
  )
}
