import type { ConversationMessage, Run } from "@mp-lb/simplcode-contracts";

/**
 * The held queued runs a completed run releases. A hold waits for a person to review what they
 * queued, so it releases only what nobody reviews: messages from agents, the server or scheduled
 * tasks. A completed restart continuation releases everything, because the restart held the queue,
 * not the person: the cut turn has now finished, so their queue goes on as it would have.
 */
export function heldRunsToRelease(
  held: ReadonlyArray<Run>,
  messages: ReadonlyArray<Pick<ConversationMessage, "id" | "createdBy" | "scheduledTaskId">>,
  completedRun: Pick<Run, "restartContinuationOfRunId">,
): ReadonlyArray<Run> {
  if (completedRun.restartContinuationOfRunId !== undefined) return held;
  const unattended = new Set(
    messages
      .filter((message) => message.createdBy !== "user" || message.scheduledTaskId !== undefined)
      .map((message) => message.id),
  );
  return held.filter((run) => unattended.has(run.userMessageId));
}
