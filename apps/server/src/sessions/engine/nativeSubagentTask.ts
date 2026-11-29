import type { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as ThreadManagementService from "../../orchestration-v2/threads/ThreadManagementService.ts";

/**
 * The parent's record of a harness's own subagent's task, which carries its
 * real status: the child thread has no runs of its own. Null until recorded.
 */
export const nativeSubagentTask = (
  parentThreadId: ThreadId,
  childThreadId: ThreadId,
) =>
  Effect.gen(function* () {
    const threads = yield* ThreadManagementService.ThreadManagementService;
    const { subagents } = yield* threads.getThreadRecords(
      parentThreadId,
      ["subagents"],
      { subagentChildThreadIds: [childThreadId] },
    );
    return (
      subagents.find(
        (task) =>
          task.origin === "provider_native" &&
          task.childThreadId === childThreadId,
      ) ?? null
    );
  });
