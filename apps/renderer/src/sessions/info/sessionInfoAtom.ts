import type { SessionId } from "@mp-lb/simplcode-sessions"
import { atom } from "jotai"

/** The session whose info modal is open, or null. */
export const sessionInfoAtom = atom<SessionId | null>(null)
