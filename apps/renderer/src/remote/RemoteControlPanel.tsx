import type { AccountState, RemoteState } from "@mp-lb/simplkode-core"
import { Switch } from "@/components/ui/switch"
import { AccountFooter } from "../account/AccountFooter"
import { AccountSignIn } from "../account/AccountSignIn"
import { getDesktop } from "../getDesktop"
import { EncryptedNote } from "./EncryptedNote"
import { RemotePairing } from "./RemotePairing"
import { RemoteQrCode } from "./RemoteQrCode"
import { RemoteStatusDot } from "./RemoteStatusDot"
import { remoteStatusText } from "./remoteStatusText"

/**
 * Remote control's popover: sign in to MAP Lab, turn it on, then open the
 * phone page (scan the code), sign in there with the same account, and
 * enter the PIN once. Everything after is end-to-end encrypted.
 */
export function RemoteControlPanel({
  account,
  remote,
}: {
  account: AccountState
  remote: RemoteState
}) {
  const header = (
    <div className="flex items-center justify-between gap-2">
      <span className="font-medium">Remote kontrol</span>
      {account.user ? (
        <Switch
          aria-label="Remote kontrol"
          checked={remote.enabled}
          onCheckedChange={(next) =>
            void getDesktop()?.remote?.setEnabled(next)
          }
        />
      ) : null}
    </div>
  )

  if (!account.user)
    return (
      <div className="flex flex-col gap-3">
        {header}
        <AccountSignIn
          state={account}
          reason="Use simplkode from your phone. Sign in with your MAP Lab account here and on your phone."
        />
      </div>
    )

  return (
    <div className="flex flex-col gap-3">
      {header}
      <p className="flex items-center gap-2 text-muted-foreground">
        <RemoteStatusDot status={remote.status} />
        {remoteStatusText[remote.status]}
      </p>
      <EncryptedNote />
      {remote.enabled ? (
        <>
          <p className="text-muted-foreground">
            Open this on your phone, sign in with the same account, and enter
            the PIN once. Next time, just open it.
          </p>
          <RemoteQrCode state={remote} />
          <RemotePairing state={remote} />
        </>
      ) : (
        <p className="text-muted-foreground">
          Turn it on to reach this computer's chats from your phone.
        </p>
      )}
      <AccountFooter user={account.user} />
    </div>
  )
}
