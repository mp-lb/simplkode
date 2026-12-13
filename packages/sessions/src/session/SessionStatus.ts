import * as Schema from "effect/Schema";

/**
 * Where a session is, which the transcript always agrees with:
 * - `idle`: waiting for the next prompt;
 * - `running`: the agent is working (including while its provider retries a
 *   failed request, which the transcript shows);
 * - `background`: the agent's turn is over, but it waits on background work
 *   it started (a subagent, a delegated task, or a background command it
 *   awaits) and carries on when that finishes;
 * - `waiting`: only the user can answer a request or unblock a background task;
 * - `failed`: the last turn ended in an error, which the transcript shows.
 *   The next prompt tries again.
 */
export const SessionStatus = Schema.Literals([
  "idle",
  "running",
  "background",
  "waiting",
  "failed",
]);
export type SessionStatus = typeof SessionStatus.Type;
