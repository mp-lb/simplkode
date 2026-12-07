import type { JobId } from "@mp-lb/simplkode-app"
import { atom } from "jotai"

/** The job whose dialog is open, or null. */
export const openJobAtom = atom<JobId | null>(null)
