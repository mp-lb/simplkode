import * as Schema from "effect/Schema";
import { LockClaim } from "./LockClaim.ts";
import { LockName } from "./LockName.ts";
import { UtcTimestamp } from "./UtcTimestamp.ts";

/**
 * Something only one agent should change at a time. At most one session
 * holds it; the others wait in its queue, in order, and the first is handed
 * the lock (and woken) when it's released.
 */
export const Lock = Schema.Struct({
  name: LockName,
  /** What the lock guards, so agents know when to take it. */
  description: Schema.String,
  holder: Schema.NullOr(LockClaim),
  queue: Schema.Array(LockClaim),
  createdAt: UtcTimestamp,
});
export type Lock = typeof Lock.Type;
