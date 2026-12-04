import type { DraftField } from "@mp-lb/simplcode-app"
import type { DraftSetup } from "./DraftSetup"

/** `setup` with the user's change to `field`, which is theirs from now on. */
export function setByUser(
  setup: DraftSetup,
  field: DraftField,
  change: Partial<
    Pick<DraftSetup, "label" | "tags" | "repoIds" | "worktrees" | "model">
  >
): DraftSetup {
  return {
    ...setup,
    ...change,
    userSet: setup.userSet.includes(field)
      ? setup.userSet
      : [...setup.userSet, field],
  }
}
