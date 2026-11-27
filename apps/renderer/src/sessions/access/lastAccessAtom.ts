import type { Access } from "@mp-lb/simplcode-sessions"
import { atomWithStorage } from "jotai/utils"

/** The access level picked last, offered for the next new session. */
export const lastAccessAtom = atomWithStorage<Access>(
  "simplcode:last-access",
  "full",
  undefined,
  { getOnInit: true }
)
