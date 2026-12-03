import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getDesktop } from "../getDesktop"
import { useRemoteState } from "../remote/useRemoteState"

/**
 * Where remote control's relay and phone page are. With both set, Settings
 * shows Remote control; empty, it's off and hidden. For testing against a
 * relay and page run locally.
 */
export function RemoteAddressesAction() {
  const state = useRemoteState()
  const remote = getDesktop()?.remote

  if (!remote || !state) return null

  // Starts again from the saved addresses whenever they change.
  return (
    <RemoteAddressesForm
      key={`${state.relayUrl ?? ""} ${state.webUrl ?? ""}`}
      initial={{ relayUrl: state.relayUrl ?? "", webUrl: state.webUrl ?? "" }}
      onSave={remote.configure}
    />
  )
}

function RemoteAddressesForm({
  initial,
  onSave,
}: {
  initial: { relayUrl: string; webUrl: string }
  onSave: (input: { relayUrl: string; webUrl: string }) => Promise<void>
}) {
  const [relayUrl, setRelayUrl] = useState(initial.relayUrl)
  const [webUrl, setWebUrl] = useState(initial.webUrl)
  const [busy, setBusy] = useState(false)

  return (
    <form
      className="flex flex-col gap-2 py-3"
      onSubmit={(event) => {
        event.preventDefault()
        setBusy(true)
        void onSave({ relayUrl, webUrl }).finally(() => setBusy(false))
      }}
    >
      <div>
        <p className="text-sm font-medium">Remote control</p>
        <p className="text-muted-foreground">
          The relay and phone page to use. With both set, Settings shows Remote
          control; clear them to turn it off.
        </p>
      </div>
      <Input
        aria-label="Relay address"
        placeholder="Relay, such as ws://192.168.0.10:4790"
        value={relayUrl}
        onChange={(event) => setRelayUrl(event.target.value)}
      />
      <Input
        aria-label="Phone page address"
        placeholder="Phone page, such as http://192.168.0.10:4791"
        value={webUrl}
        onChange={(event) => setWebUrl(event.target.value)}
      />
      <Button type="submit" size="sm" className="self-end" disabled={busy}>
        Save
      </Button>
    </form>
  )
}
