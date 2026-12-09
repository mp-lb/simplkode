import * as Schema from "effect/Schema";

/** A part of a new chat's setup that the organizer fills in until the user sets it. */
export const DraftField = Schema.Literals([
  "label",
  "tags",
  "repos",
  "worktrees",
  "model",
  "notes",
]);
export type DraftField = typeof DraftField.Type;
