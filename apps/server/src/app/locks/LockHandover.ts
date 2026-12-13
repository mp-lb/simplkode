import type { Lock } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import type * as Effect from "effect/Effect";

/** Tells the session a lock was just handed to, which wakes its agent. */
export type LockHandover = (
  sessionId: SessionId,
  lock: Lock,
) => Effect.Effect<void>;
