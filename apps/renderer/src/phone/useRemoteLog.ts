import { useSyncExternalStore } from "react"
import type { PhoneRemote } from "./PhoneRemote"

/** The remote's log, kept current. */
export function useRemoteLog(remote: PhoneRemote) {
  return useSyncExternalStore(remote.onChange, remote.log)
}
