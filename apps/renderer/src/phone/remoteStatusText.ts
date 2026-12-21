import type { PhoneStatus } from "./PhoneStatus"

/** What each connection status means, for the person holding the phone. */
export const remoteStatusText: Record<PhoneStatus, string> = {
  connecting: "Connecting…",
  noComputers:
    "No computers yet. Sign in to simplkode on your computer with the same MAP Lab account.",
  offline: "Your computers are offline. Their chats show as last seen.",
  connected: "Connected",
  updateComputer:
    "simplkode on your computer is too old for this page. Update it there, and this page connects.",
  updatePhone:
    "This page is older than simplkode on your computer. Reload to update it.",
  removed:
    "This phone was removed from your network. Sign out, then sign in again to rejoin.",
  replaced: "This phone connected again elsewhere. Reload to use it here.",
  unauthorized: "Your account was refused. Sign out and in again.",
  closed: "Disconnected",
}
