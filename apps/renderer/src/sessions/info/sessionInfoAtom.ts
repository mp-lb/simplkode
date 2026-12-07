import type { SessionId } from "@mp-lb/simplkode-sessions"
import { atom } from "jotai"

/** The session whose info modal is open, or null. */
export const sessionInfoAtom = atom<SessionId | null>(null)
