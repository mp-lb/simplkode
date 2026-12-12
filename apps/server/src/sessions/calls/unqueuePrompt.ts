import type { QueuedPromptId, SessionId } from "@mp-lb/simplkode-sessions";
import { RunId, ThreadId } from "@mp-lb/simplkode-contracts";
import { commandIdFor } from "../commandIdFor.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { dispatch } from "./dispatch.ts";

/** Removes a queued prompt: cancels its queued run. */
export const unqueuePrompt = (
  deps: SessionsDeps,
  input: {
    readonly commandId?: string | undefined;
    readonly id: SessionId;
    readonly queuedId: QueuedPromptId;
  },
) =>
  dispatch(deps, {
    type: "queued-run.cancel",
    commandId: commandIdFor(input.commandId),
    threadId: ThreadId.make(input.id),
    runId: RunId.make(input.queuedId),
  });
