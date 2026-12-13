import type { Lock } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";

/** Where a session stands after asking for a lock. */
export type LockRequestOutcome =
  | { readonly kind: "held" }
  | { readonly kind: "queued"; readonly place: number };

/**
 * A session asking for a lock takes it if it's free, else joins the end of
 * its queue. Asking again changes nothing, so it's safe to repeat.
 */
export const requestLock = (
  lock: Lock,
  sessionId: SessionId,
  note: string,
  now: string,
): { readonly lock: Lock; readonly outcome: LockRequestOutcome } => {
  if (lock.holder?.sessionId === sessionId)
    return { lock, outcome: { kind: "held" } };
  const place = lock.queue.findIndex((claim) => claim.sessionId === sessionId);
  if (place !== -1)
    return { lock, outcome: { kind: "queued", place: place + 1 } };
  const claim = { sessionId, note, since: now };
  return lock.holder === null
    ? { lock: { ...lock, holder: claim }, outcome: { kind: "held" } }
    : {
        lock: { ...lock, queue: [...lock.queue, claim] },
        outcome: { kind: "queued", place: lock.queue.length + 1 },
      };
};
