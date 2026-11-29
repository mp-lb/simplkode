import type { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as ThreadManagementService from "../../orchestration-v2/threads/ThreadManagementService.ts";
import { nativeSubagentParent } from "./nativeSubagentParent.ts";
import { nativeSubagentTask } from "./nativeSubagentTask.ts";

/**
 * For a harness's own subagent (a child thread its provider runs), its parent
 * thread and the parent's record of the task; null for any other thread.
 */
export const nativeSubagent = (threadId: ThreadId) =>
  Effect.gen(function* () {
    const threads = yield* ThreadManagementService.ThreadManagementService;
    const shell = yield* threads.getThreadShell(threadId);
    const parentThreadId = shell === null ? null : nativeSubagentParent(shell);
    if (parentThreadId === null) return null;
    return {
      parentThreadId,
      task: yield* nativeSubagentTask(parentThreadId, threadId),
    };
  });
