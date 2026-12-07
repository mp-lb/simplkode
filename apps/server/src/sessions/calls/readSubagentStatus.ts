import type { ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import type { SessionsDeps } from "../SessionsDeps.ts";

/**
 * The status of a harness's own subagent's task, from its parent's records;
 * null for any other session (no parent given) or until the task is recorded.
 */
export const readSubagentStatus = (
  deps: SessionsDeps,
  parentThreadId: ThreadId | null,
  childThreadId: ThreadId,
) =>
  parentThreadId === null
    ? Effect.succeed(null)
    : deps.engine.nativeSubagentTask(parentThreadId, childThreadId).pipe(
        Effect.map((task) => task?.status ?? null),
        Effect.catchCause((cause) =>
          Effect.logWarning("Subagent status unavailable", cause).pipe(
            Effect.as(null),
          ),
        ),
      );
