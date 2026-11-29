import type { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import {
  buildBoundedThreadProjection,
  THREAD_HISTORY_SNAPSHOT_ROW_LIMIT,
} from "../../engine/readModels/threadHistoryPaging.ts";
import * as ThreadManagementService from "../../engine/threads/ThreadManagementService.ts";
import { projectThreadProjectionForWire } from "../../engine/readModels/WireProjection.ts";

/** A thread's current projection, with its most recent history window. */
export const readThread = (threadId: ThreadId) =>
  Effect.gen(function* () {
    const threads = yield* ThreadManagementService.ThreadManagementService;
    const snapshot = yield* threads.getThreadSnapshotWindow(threadId, {
      rowLimit: THREAD_HISTORY_SNAPSHOT_ROW_LIMIT,
    });
    return {
      projection: buildBoundedThreadProjection({
        projection: projectThreadProjectionForWire(snapshot.projection),
        snapshotSequence: snapshot.snapshotSequence,
      }).projection,
      sequence: snapshot.snapshotSequence,
    };
  });
