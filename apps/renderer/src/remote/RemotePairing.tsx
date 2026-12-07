import type { RemoteState } from "@mp-lb/simplcode-core"
import { RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getDesktop } from "../getDesktop"

const pairedOn = (at: string) =>
  new Date(at).toLocaleDateString(undefined, { dateStyle: "medium" })

/**
 * Pairing: the PIN a new phone enters once (or that it's locked after too
 * many wrong ones), and the phones paired so far, each removable.
 */
export function RemotePairing({ state }: { state: RemoteState }) {
  const remote = getDesktop()?.remote

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground">
            PIN for a new phone
          </span>
          <span className="font-mono text-xl tracking-widest tabular-nums">
            {state.pin.slice(0, 3)} {state.pin.slice(3)}
          </span>
        </div>
        <Button size="xs" variant="ghost" onClick={() => void remote?.newPin()}>
          <RefreshCw />
          New PIN
        </Button>
      </div>
      {state.pinLocked ? (
        <p role="alert" className="text-xs text-destructive">
          Too many wrong PINs. Make a new PIN to pair a phone.
        </p>
      ) : null}
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">Paired phones</span>
        {state.phones.length === 0 ? (
          <span className="text-xs text-muted-foreground">None yet</span>
        ) : (
          <ul className="flex flex-col">
            {state.phones.map((phone) => (
              <li key={phone.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{phone.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {pairedOn(phone.pairedAt)}
                </span>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Remove ${phone.name}`}
                  onClick={() => void remote?.removePhone(phone.id)}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
