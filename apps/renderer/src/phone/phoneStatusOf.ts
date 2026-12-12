import type { DeviceLinkStatus } from "@mp-lb/simplkode-remote-protocol"
import type { FleetMember } from "../fleet/FleetSource"
import type { PhoneStatus } from "./PhoneStatus"

/** The phone's status, from its relay link and its computers' states. */
export function phoneStatusOf(
  relay: DeviceLinkStatus,
  computers: ReadonlyArray<FleetMember>,
  listed: boolean
): PhoneStatus {
  if (relay !== "connected") return relay
  if (!listed) return "connecting"
  if (computers.length === 0) return "noComputers"
  const states = computers.map((one) => one.state)
  if (states.some((state) => state.status === "online")) return "connected"
  if (states.some((state) => state.status === "connecting")) return "connecting"
  const update = states.find((state) => state.status === "needsUpdate")
  if (update?.status === "needsUpdate")
    return update.update === "computer" ? "updateComputer" : "updatePhone"
  if (states.every((state) => state.status === "notAllowed")) return "removed"
  return "offline"
}
