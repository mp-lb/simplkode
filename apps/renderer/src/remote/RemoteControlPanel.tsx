import type { FleetState } from "@mp-lb/simplkode-app"
import { AccountFooter } from "../account/AccountFooter"
import { AccountSignIn } from "../account/AccountSignIn"
import { EncryptedNote } from "./EncryptedNote"
import { FleetMembers } from "./FleetMembers"
import { NewDevicesNotice } from "./NewDevicesNotice"
import { RemoteQrCode } from "./RemoteQrCode"
import { RemoteStatusDot } from "./RemoteStatusDot"
import { remoteStatusText } from "./remoteStatusText"

/**
 * Remote kontrol's popover. Signing in to MAP Lab is the one switch: it
 * joins this computer to every device on the account. Then it lists them,
 * and shows the phone page to open on a phone and sign in there too.
 */
export function RemoteControlPanel({ state }: { state: FleetState }) {
  const header = <span className="font-medium">Remote kontrol</span>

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

  return (
    <div className="flex flex-col gap-3">
      {header}
      <p className="flex items-center gap-2 text-muted-foreground">
        <RemoteStatusDot status={state.relay} />
        {remoteStatusText[state.relay]}
      </p>
      <NewDevicesNotice state={state} />
      <FleetMembers state={state} />
      <EncryptedNote />
      <p className="text-muted-foreground">
        On your phone, open this and sign in with the same account.
      </p>
      <RemoteQrCode url={state.phoneUrl} />
      <AccountFooter user={state.account.user} />
    </div>
  )
}
