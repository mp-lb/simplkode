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

  async function sync(stop = false) {
    if (!connection || busy) return
    setBusy(true)
    setMessage("")

    const result = stop
      ? await callSessions(connection.app.stopSettingsSync())
      : await callSessions(connection.app.syncSettingsNow())

    setBusy(false)
    if (!result.ok) return setMessage(result.message)
    setMessage(
      stop
        ? "Automatic sync is off on this computer."
        : (result.value ?? "Synced to your MAP Lab account.")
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
              Sync pinned tags, organizer instructions, integration preferences
              and your GitHub repo list with your MAP Lab account. Paths, setup
              commands and chats stay local.
            </p>
            <p>
              {state.lastSettingsSync
                ? `Last synced ${new Date(state.lastSettingsSync).toLocaleString()}`
                : "Never synced"}
            </p>
            <p className="text-muted-foreground">
              {state.lastSettingsSync
                ? "Syncs automatically every minute."
                : "Sync now also turns on automatic sync every minute on this computer."}
            </p>
            <div role="status" className="empty:hidden">
              {busy ? "Updating…" : message}
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                disabled={!connection || busy}
                onClick={() => sync()}
              >
                Sync now
              </Button>
              {state.lastSettingsSync ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!connection || busy}
                  onClick={() => sync(true)}
                >
                  Turn off sync
                </Button>
              ) : null}
            </div>
          </>
        ) : (
          <AccountSignIn
            state={state.account}
            reason="Sign in to sync preferences and repos with your MAP Lab account."
          />
        )}
      </PopoverContent>
    </Popover>
  )
}
