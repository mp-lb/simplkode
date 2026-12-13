import type { Lock } from "@mp-lb/simplkode-app"
import { useSessionsData } from "../sessions/data/useSessionsData"

const none: ReadonlyArray<Lock> = []

/** Every lock, by name, with its holder and queue. */
export function useLocks(): ReadonlyArray<Lock> {
  return useSessionsData().locks ?? none
}
