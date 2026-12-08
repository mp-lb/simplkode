import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { AccountSignIn } from "../../account/AccountSignIn"
import { useAccountState } from "../../account/useAccountState"
import { getDesktop } from "../../getDesktop"
import { EncryptedNote } from "../../remote/EncryptedNote"
import { useRemoteState } from "../../remote/useRemoteState"
import { StepActions } from "../StepActions"

/**
 * A yes or no to remote control. Yes asks for a MAP Lab account, if
 * needed, and turns it on as soon as there is one.
 */
export function RemoteControlStep({ onDone }: { onDone: () => void }) {
  const account = useAccountState()
  const remote = useRemoteState()
  const [settingUp, setSettingUp] = useState(false)
  const signedIn = account?.user != null
  const enabling = useRef(false)

  useEffect(() => {
    if (!settingUp || !signedIn || enabling.current) return
    enabling.current = true
    void getDesktop()
      ?.remote?.setEnabled(true)
      .then(() => onDone())
  }, [settingUp, signedIn, onDone])

  if (!account || !remote)
    return (
      <>
        <p className="text-muted-foreground">
          Remote kontrol is only in the desktop app.
        </p>
        <StepActions onContinue={onDone} />
      </>
    )

  if (signedIn && remote.enabled)
    return (
      <>
        <p className="text-muted-foreground">Remote kontrol is on.</p>
        <StepActions onContinue={onDone} />
      </>
    )

  if (settingUp)
    return (
      <div className="flex flex-col gap-3">
        <AccountSignIn
          state={account}
          reason="Sign in with your MAP Lab account. On your phone, you'll sign in with the same one."
        />
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => setSettingUp(false)}
        >
          Back
        </Button>
      </div>
    )

  return (
    <div className="flex flex-col gap-4">
      <EncryptedNote />
      <div className="flex gap-2">
        <Button onClick={() => setSettingUp(true)}>Set it up</Button>
        <Button variant="outline" onClick={onDone}>
          Not now
        </Button>
      </div>
    </div>
  )
}
