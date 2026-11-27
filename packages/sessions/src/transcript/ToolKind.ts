import * as Schema from "effect/Schema";

/** What sort of action a tool entry is, so clients can pick an icon. */
export const ToolKind = Schema.Literals([
  "command",
  "edit",
  "search",
  "web",
  "agent",
  "other",
]);
export type ToolKind = typeof ToolKind.Type;
