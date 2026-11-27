import * as Schema from "effect/Schema";

/**
 * Why a sessions call failed:
 * - `not_found`: no such session, request or attachment;
 * - `unavailable`: the provider isn't installed, signed in or running;
 * - `rejected`: the call doesn't fit the session's state, such as answering
 *   a request the agent no longer waits on.
 */
export class SessionError extends Schema.TaggedError<SessionError>()(
  "SessionError",
  {
    reason: Schema.Literals(["not_found", "unavailable", "rejected"]),
    message: Schema.String,
  },
) {}
