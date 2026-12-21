import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { AccountSignIn } from "../../account/AccountSignIn"
import { useFleetState } from "../../fleet/useFleetState"
import { EncryptedNote } from "../../remote/EncryptedNote"
import { StepActions } from "../StepActions"

/**
 * Whether to connect devices. Yes asks for a MAP Lab account, which is
 * all it needs: signing in joins this computer to your devices.
 */
export function RemoteControlStep({ onDone }: { onDone: () => void }) {
  const state = useFleetState()
  const [settingUp, setSettingUp] = useState(false)
  const signedIn = state?.account.user != null

  useEffect(() => {
    if (settingUp && signedIn) onDone()
  }, [settingUp, signedIn, onDone])

  if (!state) return <StepActions onContinue={onDone} />

  if (signedIn)
    return (
      <>
        <p className="text-muted-foreground">
          This computer has joined your network.
        </p>
        <StepActions onContinue={onDone} />
      </>
    )

  if (settingUp)
    return (
      <div className="flex flex-col gap-3">
        <AccountSignIn
          state={state.account}
          reason="Sign in with your MAP Lab account. On your phone and other computers, you'll sign in with the same one."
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
