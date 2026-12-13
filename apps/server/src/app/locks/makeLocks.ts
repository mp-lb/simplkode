import type { Lock, LockName } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { LockHandover } from "./LockHandover.ts";
import type { LockStore } from "./makeLockStore.ts";
import { type LockRequestOutcome, requestLock } from "./requestLock.ts";
import { releaseLock } from "./releaseLock.ts";
import { reorderLockQueue } from "./reorderLockQueue.ts";

const now = () => new Date().toISOString();

/**
 * Locks as agents and the user work them: making them, asking for them,
 * releasing them (which hands the lock to the first in its queue and wakes
 * it), and the user's own changes to a queue.
 */
export const makeLocks = (store: LockStore, handover: LockHandover) => {
  const release = (name: LockName, sessionId: SessionId) =>
    Effect.gen(function* () {
      const { next, lock } = yield* store.change(
        name,
        (
          current,
        ): {
          lock: Lock | undefined;
          result: { next: SessionId | null; lock: Lock | undefined };
        } => {
          if (current === undefined)
            return { lock: undefined, result: { next: null, lock: undefined } };
          const released = releaseLock(current, sessionId, now());
          return { lock: released.lock, result: released };
        },
      );
      if (next !== null && lock !== undefined) yield* handover(next, lock);
      return lock;
    });

  return {
    changes: store.changes,
    current: store.current,
    /** Makes a lock; false when one by that name exists already. */
    create: (name: LockName, description: string) =>
      store.change(name, (current) =>
        current === undefined
          ? {
              lock: {
                name,
                description,
                holder: null,
                queue: [],
                createdAt: now(),
              } satisfies Lock,
              result: true,
            }
          : { lock: current, result: false },
      ),
    /** Asks for a lock for a session; null when there's no lock by that name. */
    request: (name: LockName, sessionId: SessionId, note: string) =>
      store.change(
        name,
        (
          current,
        ): { lock: Lock | undefined; result: LockRequestOutcome | null } => {
          if (current === undefined) return { lock: undefined, result: null };
          const requested = requestLock(current, sessionId, note, now());
          return { lock: requested.lock, result: requested.outcome };
        },
      ),
    /**
     * Takes a session's claim off a lock: the lock it holds, which goes to
     * the first in its queue (who is woken), or its place in the queue.
     */
    release,
    /**
     * Takes every claim a session has off every lock, as when it's archived:
     * the locks it holds go to the next in line, and it leaves every queue.
     */
    releaseAll: (sessionId: SessionId) =>
      Effect.gen(function* () {
        const claimed = (yield* store.current).filter(
          (lock) =>
            lock.holder?.sessionId === sessionId ||
            lock.queue.some((claim) => claim.sessionId === sessionId),
        );
        yield* Effect.forEach(
          claimed,
          (lock) => release(lock.name, sessionId),
          {
            discard: true,
          },
        );
      }),
    reorder: (name: LockName, order: ReadonlyArray<SessionId>) =>
      store.change(name, (current) => ({
        lock:
          current === undefined ? undefined : reorderLockQueue(current, order),
        result: undefined,
      })),
    /** Deletes a lock nobody holds or waits for; true when it went. */
    remove: (name: LockName) =>
      store.change(name, (current) =>
        current !== undefined &&
        current.holder === null &&
        current.queue.length === 0
          ? { lock: null, result: true }
          : { lock: current, result: false },
      ),
  };
};

export type Locks = ReturnType<typeof makeLocks>;
