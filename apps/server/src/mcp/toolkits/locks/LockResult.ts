import * as Schema from "effect/Schema";

/** A lock as the `lock` tool shows it to an agent. */
const LockView = Schema.Struct({
  name: Schema.String,
  description: Schema.String,
  heldBy: Schema.NullOr(Schema.String).annotate({
    description:
      '"you", the name of the chat that holds it, or null when it\'s free.',
  }),
  waiting: Schema.Number.annotate({
    description: "How many chats wait in its queue.",
  }),
  yourPlace: Schema.NullOr(Schema.Number).annotate({
    description:
      "Your place in its queue (1 is next), or null when you aren't in it.",
  }),
});

/** Output schema for the `lock` MCP tool. */
export const LockResult = Schema.Struct({
  outcome: Schema.String,
  locks: Schema.Array(LockView),
});
export type LockResult = typeof LockResult.Type;
export type LockView = typeof LockView.Type;
