import { atomWithStorage } from "jotai/utils"

/**
 * Whether the user has been through onboarding on this computer: null
 * until it's decided (a fresh install), false to show it again.
 */
export const onboardedAtom = atomWithStorage<boolean | null>(
  "simplcode:onboarded",
  null,
  undefined,
  { getOnInit: true }
)
