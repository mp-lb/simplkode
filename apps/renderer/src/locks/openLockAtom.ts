import type { LockName } from "@mp-lb/simplkode-app"
import { atom } from "jotai"

/** The lock whose dialog is open, if any. */
export const openLockAtom = atom<LockName | null>(null)
