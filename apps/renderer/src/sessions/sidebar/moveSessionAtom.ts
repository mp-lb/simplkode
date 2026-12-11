import type { SessionId } from "@mp-lb/simplkode-sessions"
import { atom } from "jotai"

/**
 * Archives or snoozes a session the way the sidebar does: moving the
 * selection off it first. The sidebar provides it; null until the sidebar is
 * up.
 */
export const moveSessionAtom = atom<{
  readonly archive: (id: SessionId) => void
  /** Snoozes with `note` as its snooze note, or none. */
  readonly snooze: (id: SessionId, until: Date, note?: string) => void
} | null>(null)
