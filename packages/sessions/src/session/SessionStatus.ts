import * as Schema from "effect/Schema";

/**
 * Where a session is, which the transcript always agrees with:
 * - `idle`: waiting for the next prompt;
 * - `running`: the agent is working (including while its provider retries a
 *   failed request, which the transcript shows);
 * - `waiting`: the agent is blocked on a request only the user can answer;
 * - `failed`: the last turn ended in an error, which the transcript shows.
 *   The next prompt tries again.
 */
export const SessionStatus = Schema.Literals([
  "idle",
  "running",
  "waiting",
  "failed",
]);
export type SessionStatus = typeof SessionStatus.Type;
