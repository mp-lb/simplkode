import type { ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as ThreadManagementService from "../../engine/threads/ThreadManagementService.ts";

/**
 * A session's thread and every subagent thread under it that isn't deleted,
 * deepest first, so deleting them in order never leaves a child without
 * its parent. Empty when the session doesn't exist.
 */
export const sessionThreads = (rootThreadId: ThreadId) =>
  Effect.gen(function* () {
    const threads = yield* ThreadManagementService.ThreadManagementService;
    const snapshot = yield* threads.getShellSnapshot({ location: "active" });
    const family = snapshot.threads.filter(
      (thread) => thread.lineage.rootThreadId === rootThreadId,
    );
    const byId = new Map(family.map((thread) => [thread.id, thread]));
    const depth = (id: ThreadId): number => {
      const parent = byId.get(id)?.lineage.parentThreadId ?? null;
      return parent === null || !byId.has(parent) ? 0 : 1 + depth(parent);
    };
    return family
      .map((thread) => thread.id)
      .toSorted((a, b) => depth(b) - depth(a));
  });
