import type { DraftField, DraftOrganization } from "@mp-lb/simplkode-app"
import type { DraftSetup } from "./DraftSetup"
import { isUserSet } from "./isUserSet"

/**
 * What the organizer has picked in `setup`, to show it next time so it
 * tweaks its picks rather than starting over: null for the fields the user
 * has set, and for those it left empty.
 */
export function organizerPicks(setup: DraftSetup): DraftOrganization {
  const pick = <A>(field: DraftField, value: A, empty: boolean) =>
    empty || isUserSet(setup, field) ? null : value

  return {
    label: pick("label", setup.label, !setup.label),
    tags: pick("tags", setup.tags, setup.tags.length === 0),
    repoIds: pick("repos", setup.repoIds, setup.repoIds.length === 0),
    worktrees: pick("worktrees", setup.worktrees, !setup.worktrees),
    model: pick("model", setup.model, setup.model === null),
    notes: pick("notes", setup.notes, setup.notes === ""),
  }
}
