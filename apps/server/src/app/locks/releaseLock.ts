import type { Lock } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";

/**
 * Takes a session's claim off a lock. Holding it, the first in the queue
 * takes it, from now (`next`); waiting for it, it leaves the queue.
 */
export const releaseLock = (
  lock: Lock,
  sessionId: SessionId,
  now: string,
): { readonly lock: Lock; readonly next: SessionId | null } => {
  if (lock.holder?.sessionId !== sessionId)
    return {
      lock: {
        ...lock,
        queue: lock.queue.filter((claim) => claim.sessionId !== sessionId),
      },
      next: null,
    };
  const [first, ...rest] = lock.queue;
  return first === undefined
    ? { lock: { ...lock, holder: null }, next: null }
    : {
        lock: { ...lock, holder: { ...first, since: now }, queue: rest },
        next: first.sessionId,
      };
};
