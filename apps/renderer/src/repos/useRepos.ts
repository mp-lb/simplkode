import type { Repo } from "@mp-lb/simplcode-app"
import { useSessionsData } from "../sessions/data/useSessionsData"

const none: ReadonlyArray<Repo> = []

/** Every repo the user has added, sorted by slug, each with its tags in order. */
export function useRepos(): ReadonlyArray<Repo> {
  return useSessionsData().repos ?? none
}
