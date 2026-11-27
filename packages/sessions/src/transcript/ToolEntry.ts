import * as Schema from "effect/Schema";
import { ToolKind } from "./ToolKind.ts";

/** An action the agent took: a command, a file change, a search and so on. */
export const ToolEntry = Schema.Struct({
  type: Schema.Literal("tool"),
  id: Schema.String,
  at: Schema.String,
  kind: ToolKind,
  /** One line, such as the command or the files changed. */
  title: Schema.String,
  /** Longer output, such as the command's output; null when there is none. */
  detail: Schema.NullOr(Schema.String),
  status: Schema.Literals(["running", "done", "failed"]),
});
export type ToolEntry = typeof ToolEntry.Type;
