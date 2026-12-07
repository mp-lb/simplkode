import { useSyncExternalStore } from "react"
import type { PhoneRemote } from "./PhoneRemote"

/** The remote's timed calls, kept current. */
export function useRemoteCalls(remote: PhoneRemote) {
  return useSyncExternalStore(remote.onChange, remote.calls)
}
