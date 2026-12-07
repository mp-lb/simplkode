import type { ThreadId } from "@mp-lb/simplkode-contracts";
import * as Stream from "effect/Stream";
import type { SessionsDeps } from "../SessionsDeps.ts";

/**
 * Emits whenever a session may have changed after `afterSequence`: its own
 * thread's events and, for a harness's own subagent (`parentThreadId` given),
 * changes to its parent's record of the task, which carries its status.
 */
export const sessionChanges = (
  deps: SessionsDeps,
  threadId: ThreadId,
  parentThreadId: ThreadId | null,
  afterSequence: number,
) => {
  const own = deps.engine.threadChanges(threadId, afterSequence);
  return parentThreadId === null
    ? own
    : Stream.merge(
        own,
        deps.engine.subagentChanges(parentThreadId, threadId, afterSequence),
      );
};
