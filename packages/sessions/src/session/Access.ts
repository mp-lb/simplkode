import * as Schema from "effect/Schema";

/**
 * How much the agent may do without asking:
 * - `ask`: ask before commands and file changes;
 * - `edits`: change files freely, ask before anything else;
 * - `auto`: the provider approves routine actions, and asks about the rest;
 * - `full`: never ask.
 */
export const Access = Schema.Literals(["ask", "edits", "auto", "full"]);
export type Access = typeof Access.Type;
