import type { RemoteState } from "@mp-lb/simplcode-core"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { getDesktop } from "../getDesktop"
import { SettingRow } from "../settings/SettingRow"
import { useRemoteState } from "./useRemoteState"

const statusText: Record<RemoteState["status"], string> = {
  off: "Off",
  connecting: "Connecting to the relay…",
  waiting: "Waiting for your phone",
  connected: "Your phone is connected",
  replaced: "Another copy of Simplcode took over this pairing",
  closed: "Stopped",
}

/**
 * Use Simplcode from a phone: pair one by scanning a QR code, see whether
 * it's connected, and unpair it. Shown once remote control's addresses are
 * set (in the debug dialog).
 */
export function RemoteSettings() {
  const state = useRemoteState()
  const remote = getDesktop()?.remote
  const [busy, setBusy] = useState(false)

  if (!state || !remote) return null

  const run = (action: () => Promise<void>) => {
    setBusy(true)
    void action().finally(() => setBusy(false))
  }

  return (
    <div className="divide-y">
      <SettingRow
        label="Phone"
        description={
          state.paired ? statusText[state.status] : "No phone paired"
        }
      >
        <div className="flex gap-1">
          {state.paired ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => run(remote.unpair)}
            >
              Unpair
            </Button>
          ) : null}
          <Button
            size="sm"
            variant={state.paired ? "outline" : "default"}
            disabled={busy}
            onClick={() => run(remote.pair)}
          >
            {state.paired ? "Pair again" : "Pair a phone"}
          </Button>
        </div>
      </SettingRow>
      {state.qrSvg && state.link ? (
        <div className="flex flex-col items-start gap-2 py-3">
          <p className="text-muted-foreground">
            Scan this with your phone, or open the link on it. Pairing again
            makes a new code, and the old one stops working.
          </p>
          <img
            alt="Pairing QR code"
            className="size-44 bg-white"
            src={`data:image/svg+xml;utf8,${encodeURIComponent(state.qrSvg)}`}
          />
          <a
            href={state.link}
            className="max-w-full truncate text-xs text-muted-foreground underline"
          >
            {state.link}
          </a>
        </div>
      ) : null}
    </div>
  )
}
