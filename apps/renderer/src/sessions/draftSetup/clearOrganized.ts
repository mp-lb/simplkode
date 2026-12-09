import type { DraftSetup } from "./DraftSetup"
import { isUserSet } from "./isUserSet"

/** `setup` without the organizer's picks, as when the message is cleared. */
export function clearOrganized(setup: DraftSetup): DraftSetup {
  return {
    ...setup,
    label: isUserSet(setup, "label") ? setup.label : null,
    tags: isUserSet(setup, "tags") ? setup.tags : [],
    repoIds: isUserSet(setup, "repos") ? setup.repoIds : [],
    worktrees: isUserSet(setup, "worktrees") ? setup.worktrees : false,
    model: isUserSet(setup, "model") ? setup.model : null,
    notes: isUserSet(setup, "notes") ? setup.notes : "",
  }
}
