import type { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import * as ThreadManagementService from "../../orchestration-v2/threads/ThreadManagementService.ts";

/**
 * Emits whenever the parent's record of a harness's own subagent changes
 * after `afterSequence`, such as when it starts, finishes or is stopped.
 * Those changes are events on the parent thread, not the subagent's own.
 */
export const subagentChanges = (
  parentThreadId: ThreadId,
  childThreadId: ThreadId,
  afterSequence: number,
) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const threads = yield* ThreadManagementService.ThreadManagementService;
      return threads
        .streamStoredEventsFrom({
          threadId: parentThreadId,
          afterSequence,
          eventType: "subagent.updated",
        })
        .pipe(
          Stream.filter(
            ({ event }) =>
              event.type === "subagent.updated" &&
              event.payload.childThreadId === childThreadId,
          ),
        );
    }),
  );
