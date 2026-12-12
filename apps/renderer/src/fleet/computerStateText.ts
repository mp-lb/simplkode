import type { FleetComputer } from "@mp-lb/simplkode-app"
import { formatAgo } from "../jobCenter/formatAgo"

/** Where this device stands with a computer, for the person at it. */
export function computerStateText(computer: FleetComputer, now: number) {
  const { state } = computer

  switch (state.status) {
    case "online":
      return computer.version
        ? `Online, simplkode ${computer.version.appVersion}`
        : "Online"
    case "connecting":
      return "Connecting…"
    case "offline":
      return `Offline, last seen ${formatAgo(computer.lastSeen, now)}`
    case "needsUpdate":
      return state.update === "computer"
        ? "Needs an update to simplkode there"
        : "Needs an update to simplkode here"
    case "notAllowed":
      return "Not allowed: it doesn't accept this device"
  }
}
