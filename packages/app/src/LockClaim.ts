import { SessionId } from "@mp-lb/simplkode-sessions";
import * as Schema from "effect/Schema";
import { UtcTimestamp } from "./UtcTimestamp.ts";

/** A session holding a lock, or waiting in its queue, and what it wants it for. */
export const LockClaim = Schema.Struct({
  sessionId: SessionId,
  /** What the agent said it needs the lock for; empty for nothing. */
  note: Schema.String,
  /** When it took the lock, or joined the queue. */
  since: UtcTimestamp,
});
export type LockClaim = typeof LockClaim.Type;
