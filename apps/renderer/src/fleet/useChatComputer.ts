import type { SessionId } from "@mp-lb/simplkode-sessions"
import type { FleetMember } from "./FleetSource"
import { useFleetView } from "./useFleetView"

/**
 * The computer a chat is on, when it's worth saying: there's more than one,
 * and it isn't this window's own. Null otherwise.
 */
export function useChatComputer(id: SessionId): FleetMember | null {
  const fleet = useFleetView()
  if (!fleet) return null
  const members = fleet.members()
  if (members.length < 2) return null
  const owner = fleet.computerOf(id)
  const member = members.find((one) => one.id === owner)
  return member && !member.local ? member : null
}
