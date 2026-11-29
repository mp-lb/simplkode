import {
  isProviderNativeSubagentThread,
  type ThreadId,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as ThreadManagementService from "../../orchestration-v2/ThreadManagementService.ts";

/**
 * For a harness's own subagent (a child thread its provider runs), its parent
 * thread and the parent's record of the task; null for any other thread.
 */
export const nativeSubagent = (threadId: ThreadId) =>
  Effect.gen(function* () {
    const threads = yield* ThreadManagementService.ThreadManagementService;
    const shell = yield* threads.getThreadShell(threadId);
    const parentThreadId = shell?.lineage.parentThreadId ?? null;
    if (
      shell === null ||
      parentThreadId === null ||
      !isProviderNativeSubagentThread(shell)
    ) {
      return null;
    }
    const { subagents } = yield* threads.getThreadRecords(
      parentThreadId,
      ["subagents"],
      { subagentChildThreadIds: [threadId] },
    );
    return {
      parentThreadId,
      task:
        subagents.find(
          (task) =>
            task.origin === "provider_native" &&
            task.childThreadId === threadId,
        ) ?? null,
    };
  });
