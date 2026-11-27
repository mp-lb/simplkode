import * as Schema from "effect/Schema";

/**
 * - `idle`: waiting for the next prompt;
 * - `running`: the agent is working;
 * - `waiting`: the agent is blocked on a request only the user can answer.
 */
export const SessionStatus = Schema.Literals(["idle", "running", "waiting"]);
export type SessionStatus = typeof SessionStatus.Type;
