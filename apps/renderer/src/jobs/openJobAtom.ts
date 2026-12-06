import type { JobId } from "@mp-lb/simplcode-app"
import { atom } from "jotai"

/** The job whose dialog is open, or null. */
export const openJobAtom = atom<JobId | null>(null)
