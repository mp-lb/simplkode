import type { QueuedPromptId, SessionId } from "@mp-lb/simplcode-sessions";
import { RunId, ThreadId } from "@mp-lb/simplcode-contracts";
import { newIds } from "../newIds.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { dispatch } from "./dispatch.ts";

/** Removes a queued prompt: cancels its queued run. */
export const unqueuePrompt = (
  deps: SessionsDeps,
  input: { readonly id: SessionId; readonly queuedId: QueuedPromptId },
) =>
  dispatch(deps, {
    type: "queued-run.cancel",
    commandId: newIds.command(),
    threadId: ThreadId.make(input.id),
    runId: RunId.make(input.queuedId),
  });
