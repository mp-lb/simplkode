import type { DraftField } from "@mp-lb/simplkode-app"
import type { DraftSetup } from "./DraftSetup"

/** `setup` with the user's change to `field`, which is theirs from now on. */
export function setByUser(
  setup: DraftSetup,
  field: DraftField,
  change: Partial<
    Pick<
      DraftSetup,
      "label" | "tags" | "repoIds" | "worktrees" | "model" | "notes"
    >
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
