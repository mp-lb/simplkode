import type { FleetState } from "@mp-lb/simplkode-app"
import { ArrowLeft, ChevronRight, Plus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { AccountSignIn } from "../account/AccountSignIn"
import { EncryptedNote } from "./EncryptedNote"
import { FleetMembers } from "./FleetMembers"
import { NewDevicesNotice } from "./NewDevicesNotice"
import { RemoteQrCode } from "./RemoteQrCode"
import { RemoteStatusDot } from "./RemoteStatusDot"
import { remoteStatusText } from "./remoteStatusText"

export function DevicesPanel({ state }: { state: FleetState }) {
  const [adding, setAdding] = useState(false)
  const header = <h2 className="text-sm font-medium">Devices</h2>

  if (!state.account.user)
    return (
      <div className="flex flex-col gap-3">
        {header}
        <AccountSignIn
          state={state.account}
          reason="Use simplkode from your phone and your other computers. Sign in with your MAP Lab account here and on each of them."
        />
      </div>
    )

  if (adding)
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Button
            autoFocus
            size="icon-xs"
            variant="ghost"
            aria-label="Back to devices"
            onClick={() => setAdding(false)}
          >
            <ArrowLeft />
          </Button>
          <h2 className="text-sm font-medium">Add a device</h2>
        </div>
        <section className="flex flex-col gap-2">
          <h3 className="font-medium">Phone or tablet</h3>
          <p className="text-muted-foreground">
            Scan the code or open the link, then sign in with the same MAP Lab
            account.
          </p>
          <RemoteQrCode url={state.phoneUrl} />
        </section>
        <section className="space-y-1 border-t pt-3">
          <h3 className="font-medium">Another computer</h3>
          <p className="text-muted-foreground">
            Open simplkode on the other computer and sign in with the same MAP
            Lab account. It will appear here automatically.
          </p>
        </section>
        <EncryptedNote />
      </div>
    )

  return (
    <div className="flex flex-col gap-3">
      <div className="space-y-1">
        {header}
        <p className="flex items-center gap-2 text-muted-foreground">
          <RemoteStatusDot status={state.relay} />
          {remoteStatusText[state.relay]}
        </p>
      </div>
      <NewDevicesNotice state={state} />
      <FleetMembers state={state} />
      <Button
        variant="outline"
        className="justify-start"
        onClick={() => setAdding(true)}
      >
        <Plus /> Add a device{" "}
        <ChevronRight className="ml-auto text-muted-foreground" />
      </Button>
      <EncryptedNote />
    </div>
  )
}
