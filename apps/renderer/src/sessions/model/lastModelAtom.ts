import type { ModelChoice } from "@mp-lb/simplkode-sessions"
import { atomWithStorage } from "jotai/utils"

/** The model picked last, offered for the next new session. */
export const lastModelAtom = atomWithStorage<ModelChoice | null>(
  "simplkode:last-model",
  null,
  undefined,
  { getOnInit: true }
)
