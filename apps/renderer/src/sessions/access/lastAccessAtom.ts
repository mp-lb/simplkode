import type { Access } from "@mp-lb/simplkode-sessions"
import { atomWithStorage } from "jotai/utils"

/** The access level picked last, offered for the next new session. */
export const lastAccessAtom = atomWithStorage<Access>(
  "simplkode:last-access",
  "full",
  undefined,
  { getOnInit: true }
)
