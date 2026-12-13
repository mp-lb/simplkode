import type { Lock } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";

/** Puts a lock's queue in the order given; any session left out keeps its place after them. */
export const reorderLockQueue = (
  lock: Lock,
  order: ReadonlyArray<SessionId>,
): Lock => {
  const listed = order.flatMap((id) =>
    lock.queue.filter((claim) => claim.sessionId === id),
  );
  const rest = lock.queue.filter((claim) => !order.includes(claim.sessionId));
  return { ...lock, queue: [...listed, ...rest] };
};
