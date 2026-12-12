import { useFleetState } from "../../fleet/useFleetState"

/** Whether this computer is signed in, so in the fleet. */
export function RemoteControlSummary() {
  const state = useFleetState()

  return state?.account.user
    ? "On. Open the phone page from Remote kontrol in the toolbar."
    : "Off"
}
