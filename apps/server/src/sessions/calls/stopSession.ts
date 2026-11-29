import type { SessionId } from "@mp-lb/simplcode-sessions";
import {
  isOrchestrationV2WorkActive,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import { newIds } from "../newIds.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { dispatch } from "./dispatch.ts";

/**
 * Stops whatever the agent is doing; the session stays open. A harness's own
 * subagent is stopped through its parent, as only its provider drives it.
 */
export const stopSession = (
  deps: SessionsDeps,
  input: { readonly id: SessionId },
) =>
  Effect.gen(function* () {
    const threadId = ThreadId.make(input.id);
    const native = yield* deps.engine
      .nativeSubagent(threadId)
      .pipe(Effect.mapError(rejected));
    if (native === null) {
      return yield* dispatch(deps, {
        type: "thread.stop",
        commandId: newIds.command(),
        threadId,
      });
    }
    const task = native.task;
    if (task?.runId == null || !isOrchestrationV2WorkActive(task.status))
      return;
    yield* dispatch(deps, {
      type: "subagent.stop",
      commandId: newIds.command(),
      threadId: native.parentThreadId,
      runId: task.runId,
      subagentId: task.id,
    });
  });
