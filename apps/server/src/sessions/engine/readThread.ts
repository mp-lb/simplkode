import type { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import { buildBoundedThreadProjection } from "../../engine/readModels/threadHistoryPaging.ts";
import * as ThreadManagementService from "../../engine/threads/ThreadManagementService.ts";
import { projectThreadProjectionForWire } from "../../engine/readModels/WireProjection.ts";
import { feedWindow } from "./feedWindow.ts";

/**
 * A thread's current projection with its most recent history window, widened
 * by `earlierPages` older pages, and whether older history is left out.
 */
export const readThread = (threadId: ThreadId, earlierPages = 0) =>
  Effect.gen(function* () {
    const threads = yield* ThreadManagementService.ThreadManagementService;
    const window = feedWindow(earlierPages);
    const snapshot = yield* threads.getThreadSnapshotWindow(threadId, {
      rowLimit: window.rowLimit,
    });
    const bounded = buildBoundedThreadProjection({
      projection: projectThreadProjectionForWire(snapshot.projection),
      snapshotSequence: snapshot.snapshotSequence,
      policy: window.policy,
    });
    return {
      projection: bounded.projection,
      hasMoreHistory: bounded.hasMoreHistory,
      sequence: snapshot.snapshotSequence,
    };
  });
