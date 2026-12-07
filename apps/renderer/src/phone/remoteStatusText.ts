import type { PhoneStatus } from "./PhoneStatus"

/** What each connection status means, for the person holding the phone. */
export const remoteStatusText: Record<PhoneStatus, string> = {
  connecting: "Connecting to the relay…",
  waiting: "Waiting for your computer. Turn on remote control in Simplcode.",
  securing: "Encrypting the connection…",
  needsPin: "Enter the PIN from Remote control on your computer.",
  pairing: "Pairing with your computer…",
  checking: "Checking Simplcode on your computer…",
  connected: "Connected",
  updateComputer:
    "Simplcode on your computer is too old for this page. Update it there, and this page connects.",
  updatePhone:
    "This page is older than Simplcode on your computer. Reload to update it.",
  replaced: "Replaced by another connection. Reload to use it here.",
  unauthorized: "Your account was refused. Sign out and in again.",
  closed: "Disconnected",
}
