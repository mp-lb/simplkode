import type { QueuedPromptId, SessionId } from "@mp-lb/simplkode-sessions";
import { RunId, ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import { commandIdFor } from "../commandIdFor.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { dispatch } from "./dispatch.ts";

/** Run statuses a queued prompt can be steered into. */
const steerableStatuses: ReadonlySet<string> = new Set(["starting", "running"]);

/**
 * Sends a queued prompt now, as T3 Code's "Send now" does: into the turn the
 * agent is working on, or as a new turn when there's none.
 */
export const sendQueuedNow = (
  deps: SessionsDeps,
  input: {
    readonly commandId?: string | undefined;
    readonly id: SessionId;
    readonly queuedId: QueuedPromptId;
  },
) =>
  Effect.gen(function* () {
    const threadId = ThreadId.make(input.id);
    const runId = RunId.make(input.queuedId);
    const { projection } = yield* deps.engine
      .readThread(threadId)
      .pipe(Effect.mapError(rejected));
    const active = projection.runs.find((run) =>
      steerableStatuses.has(run.status),
    );
    yield* dispatch(
      deps,
      active === undefined
        ? {
            type: "queued-run.start",
            commandId: commandIdFor(input.commandId),
            threadId,
            runId,
          }
        : {
            type: "queued-message.promote-to-steer",
            commandId: commandIdFor(input.commandId),
            threadId,
            queuedRunId: runId,
            targetRunId: active.id,
          },
    );
  });
