import type { SessionId } from "@mp-lb/simplcode-sessions";
import { ThreadId } from "@mp-lb/simplcode-contracts";
import { newIds } from "../newIds.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { dispatch } from "./dispatch.ts";

/** Stops whatever the agent is doing; the session stays open. */
export const stopSession = (
  deps: SessionsDeps,
  input: { readonly id: SessionId },
) =>
  dispatch(deps, {
    type: "thread.stop",
    commandId: newIds.command(),
    threadId: ThreadId.make(input.id),
  });
