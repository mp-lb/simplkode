import { useAccountState } from "../../account/useAccountState"
import { useRemoteState } from "../../remote/useRemoteState"

/** Whether remote control is on. */
export function RemoteControlSummary() {
  const account = useAccountState()
  const remote = useRemoteState()

  return account?.user && remote?.enabled
    ? "On. Pair your phone from Remote control in the toolbar."
    : "Off"
}
