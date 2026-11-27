import type { ModelChoice } from "@mp-lb/simplcode-sessions"
import { atomWithStorage } from "jotai/utils"

/** The model picked last, offered for the next new session. */
export const lastModelAtom = atomWithStorage<ModelChoice | null>(
  "simplcode:last-model",
  null,
  undefined,
  { getOnInit: true }
)
