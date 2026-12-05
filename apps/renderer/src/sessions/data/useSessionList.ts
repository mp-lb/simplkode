import type { Session } from "@mp-lb/simplcode-sessions"
import { useSessionsData } from "./useSessionsData"

const none: ReadonlyArray<Session> = []

/** Every session, most recently active first. */
export function useSessionList(): ReadonlyArray<Session> {
  return useSessionsData().sessions ?? none
}
