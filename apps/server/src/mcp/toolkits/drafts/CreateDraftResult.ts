import { Access } from "@mp-lb/simplcode-sessions";
import * as Schema from "effect/Schema";

/** Output schema for the `create_draft` MCP tool. */
export const CreateDraftResult = Schema.Struct({
  draftId: Schema.String.annotate({
    description: "Identifier of the created draft.",
  }),
  title: Schema.NullOr(Schema.String),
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
export type CreateDraftResult = typeof CreateDraftResult.Type;
