import type { Lock } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";

/**
 * Releases a lock: the first in its queue takes it, from now. Given a
 * session, only that session's claim goes: releasing the lock it holds, or
 * leaving the queue it waits in. Without one, the holder is released,
 * whoever it is. `next` is the session handed the lock, if any.
 */
export const releaseLock = (
  lock: Lock,
  sessionId: SessionId | null,
  now: string,
): { readonly lock: Lock; readonly next: SessionId | null } => {
  if (sessionId !== null && lock.holder?.sessionId !== sessionId)
    return {
      lock: { ...lock, queue: lock.queue.filter((claim) => claim.sessionId !== sessionId) },
      next: null,
    };
  if (lock.holder === null) return { lock, next: null };
  const [first, ...rest] = lock.queue;
  return first === undefined
    ? { lock: { ...lock, holder: null }, next: null }
    : { lock: { ...lock, holder: { ...first, since: now }, queue: rest }, next: first.sessionId };
};
