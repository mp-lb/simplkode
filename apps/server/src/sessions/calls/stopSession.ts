import type { SessionId } from "@mp-lb/simplkode-sessions";
import { isWorkActive, ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import { commandIdFor } from "../commandIdFor.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { dispatch } from "./dispatch.ts";

/**
 * Stops whatever the agent is doing; the session stays open. A harness's own
 * subagent is stopped through its parent, as only its provider drives it.
 */
export const stopSession = (
  deps: SessionsDeps,
  input: {
    readonly commandId?: string | undefined;
    readonly id: SessionId;
  },
) =>
  Effect.gen(function* () {
    const threadId = ThreadId.make(input.id);
    const native = yield* deps.engine
      .nativeSubagent(threadId)
      .pipe(Effect.mapError(rejected));
    if (native === null) {
      return yield* dispatch(deps, {
        type: "thread.stop",
        commandId: commandIdFor(input.commandId),
        threadId,
      });
    }
    const task = native.task;
    if (task?.runId == null || !isWorkActive(task.status)) return;
    yield* dispatch(deps, {
      type: "subagent.stop",
      commandId: commandIdFor(input.commandId),
      threadId: native.parentThreadId,
      runId: task.runId,
      subagentId: task.id,
    });
  });
