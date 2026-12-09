import type { DraftOrganization } from "@mp-lb/simplkode-app"
import { sortTags } from "../../ordering/sortTags"
import type { DraftSetup } from "./DraftSetup"
import { isUserSet } from "./isUserSet"

/**
 * `setup` with the organizer's picks in the fields the user hasn't set.
 * A null pick changes nothing: the organizer had no say, or (for the
 * label) the message didn't say enough, so the last label stands.
 */
export function applyOrganization(
  setup: DraftSetup,
  picks: DraftOrganization
): DraftSetup {
  return {
    ...setup,
    label:
      picks.label !== null && !isUserSet(setup, "label")
        ? picks.label
        : setup.label,
    tags:
      picks.tags !== null && !isUserSet(setup, "tags")
        ? sortTags(picks.tags)
        : setup.tags,
    repoIds:
      picks.repoIds !== null && !isUserSet(setup, "repos")
        ? picks.repoIds
        : setup.repoIds,
    worktrees:
      picks.worktrees !== null && !isUserSet(setup, "worktrees")
        ? picks.worktrees
        : setup.worktrees,
    model:
      picks.model !== null && !isUserSet(setup, "model")
        ? picks.model
        : setup.model,
    notes:
      picks.notes !== null && !isUserSet(setup, "notes")
        ? picks.notes
        : setup.notes,
  }
}
