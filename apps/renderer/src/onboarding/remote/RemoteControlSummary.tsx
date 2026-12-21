import { useFleetState } from "../../fleet/useFleetState"

/** Whether this computer is signed in, so in the fleet. */
export function RemoteControlSummary() {
  const state = useFleetState()

  return state?.account.user
    ? "Open Devices in the toolbar and choose Add a device to connect your phone."
    : "Off"
}
