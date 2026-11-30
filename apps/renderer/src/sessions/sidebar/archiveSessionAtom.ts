import type { SessionId } from "@mp-lb/simplcode-sessions"
import { atom } from "jotai"

/**
 * Archives a session the way the sidebar does: moving the selection off it
 * first. The sidebar provides it; null until the sidebar is up.
 */
export const archiveSessionAtom = atom<{
  readonly archive: (id: SessionId) => void
} | null>(null)
