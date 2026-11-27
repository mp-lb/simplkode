import type { ModelSelection } from "@mp-lb/simplcode-contracts"
import { atomWithStorage } from "jotai/utils"

/** The model picked last, offered for the next new session. */
export const lastModelSelectionAtom = atomWithStorage<ModelSelection | null>(
  "simplcode:last-model-selection",
  null,
  undefined,
  { getOnInit: true }
)
