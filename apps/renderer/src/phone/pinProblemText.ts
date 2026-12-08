import type { RefuseReason } from "@mp-lb/simplkode-remote-protocol"

/** Why the phone needs the PIN again, for the person holding it. */
export const pinProblemText: Record<RefuseReason, string> = {
  wrongPin: "That PIN didn't match. Check Remote kontrol on your computer.",
  locked:
    "Too many wrong PINs. Make a new PIN in Remote kontrol on your computer, then enter it here.",
  unknownPhone:
    "Your computer doesn't know this phone any more. Enter its PIN to pair again.",
}
