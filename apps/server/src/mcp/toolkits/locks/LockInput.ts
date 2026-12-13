import { LockName } from "@mp-lb/simplkode-app";
import * as Schema from "effect/Schema";

/** Input schema for the `lock` MCP tool. */
export const LockInput = Schema.Struct({
  action: Schema.Literals(["list", "create", "request", "release"]).annotate({
    description:
      "list: every lock and what it guards. create: make a lock (name and description). request: take a lock, or join its queue. release: let go of a lock you hold, or leave its queue.",
  }),
  name: Schema.optional(
    LockName.annotate({
      description:
        "The lock's name: a short lowercase slug such as fleet-changes.",
    }),
  ),
  description: Schema.optional(
    Schema.String.check(
      Schema.isTrimmed(),
      Schema.isNonEmpty(),
      Schema.isMaxLength(300),
    ).annotate({
      description:
        "For create: what the lock guards, so other agents know when to take it.",
    }),
  ),
  note: Schema.optional(
    Schema.String.check(Schema.isMaxLength(200)).annotate({
      description:
        "For request: what you need the lock for, shown to the user.",
    }),
  ),
});
export type LockInput = typeof LockInput.Type;
