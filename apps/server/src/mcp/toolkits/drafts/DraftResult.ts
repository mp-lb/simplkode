import { Access } from "@mp-lb/simplkode-sessions";
import * as Schema from "effect/Schema";

/** A draft as `create_draft` and `update_draft` report it. */
export const DraftResult = Schema.Struct({
  draftId: Schema.String.annotate({
    description: "Identifier of the draft.",
  }),
  ref: Schema.String.annotate({
    description:
      "The draft's short reference, shown on it in the app. Use it, with its label, when telling the user about the draft.",
  }),
  label: Schema.String.annotate({
    description:
      "What the sidebar shows for it now: its title, or else the start of its prompt. Preparation may give it a title later.",
  }),
  repos: Schema.Array(Schema.String),
  worktrees: Schema.Boolean,
  tags: Schema.Array(Schema.String),
  model: Schema.NullOr(
    Schema.Struct({
      provider: Schema.String,
      model: Schema.String,
    }),
  ),
  access: Schema.NullOr(Access),
  pinned: Schema.Boolean,
});
export type DraftResult = typeof DraftResult.Type;
