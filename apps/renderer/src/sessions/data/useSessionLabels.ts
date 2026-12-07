import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useSessionsData } from "./useSessionsData"

const none: ReadonlyMap<SessionId, SessionLabels> = new Map()

/**
 * The app's labels (snoozes, archived) by session, each with its tags in
 * order. Unlabelled sessions are missing.
 */
export function useSessionLabels(): ReadonlyMap<SessionId, SessionLabels> {
  return useSessionsData().labels ?? none
}
