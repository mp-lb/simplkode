import type { ResolvedRepo } from "@mp-lb/simplkode-app"
import { useSessionsData } from "../sessions/data/useSessionsData"

const none: ReadonlyArray<ResolvedRepo> = []

/**
 * Every repo the user has added, sorted by slug, each with its settings in
 * effect (its `.simplkode/config.yaml` filling what the app leaves empty)
 * and its tags in order.
 */
export function useRepos(): ReadonlyArray<ResolvedRepo> {
  return useSessionsData().repos ?? none
}
