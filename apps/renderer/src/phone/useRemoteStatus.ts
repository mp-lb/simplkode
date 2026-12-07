import { useSyncExternalStore } from "react"
import type { PhoneRemote } from "./PhoneRemote"

/** The remote's connection status, kept current. */
export function useRemoteStatus(remote: PhoneRemote) {
  return useSyncExternalStore(remote.onChange, remote.status)
}
