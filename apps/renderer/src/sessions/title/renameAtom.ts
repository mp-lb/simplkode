import type { SessionId } from "@mp-lb/simplcode-sessions"
import { atom } from "jotai"

/** The session being renamed in its header, if any: one at a time. */
export const renameAtom = atom<SessionId | null>(null)
