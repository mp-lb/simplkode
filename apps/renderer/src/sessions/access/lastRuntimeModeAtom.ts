import {
  DEFAULT_RUNTIME_MODE,
  type RuntimeMode,
} from "@mp-lb/simplcode-contracts"
import { atomWithStorage } from "jotai/utils"

/** The access mode picked last, offered for the next new session. */
export const lastRuntimeModeAtom = atomWithStorage<RuntimeMode>(
  "simplcode:last-runtime-mode",
  DEFAULT_RUNTIME_MODE,
  undefined,
  { getOnInit: true }
)
