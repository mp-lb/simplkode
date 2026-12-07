import * as Schema from "effect/Schema";

/** An action simplkode can run on a repo's Zapper stack. */
export const ZapperAction = Schema.Literals(["up", "down", "restart", "task"]);
export type ZapperAction = typeof ZapperAction.Type;
