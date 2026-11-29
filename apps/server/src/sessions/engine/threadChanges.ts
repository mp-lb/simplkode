import type { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import * as ThreadManagementService from "../../orchestration-v2/threads/ThreadManagementService.ts";
import * as ThreadViewers from "../../orchestration-v2/threads/ThreadViewers.ts";

/**
 * Emits whenever a thread's stored events move past `afterSequence`. While it
 * runs, the thread counts as viewed, so the engine delivers its updates first.
 */
export const threadChanges = (threadId: ThreadId, afterSequence: number) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const threads = yield* ThreadManagementService.ThreadManagementService;
      const viewers = yield* ThreadViewers.ThreadViewers;
      yield* viewers.view(threadId);
      return threads.streamStoredEventsFrom({ threadId, afterSequence });
    }),
  );
