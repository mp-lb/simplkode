import type {
  RequestId,
  RequestResponse,
  SessionId,
} from "@mp-lb/simplkode-sessions";
import { RuntimeRequestId, ThreadId } from "@mp-lb/simplkode-contracts";
import { commandIdFor } from "../commandIdFor.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { approvalDecisions } from "../translate/approvalDecisions.ts";
import { dispatch } from "./dispatch.ts";

/** Answers an approval or the agent's questions. */
export const respondToRequest = (
  deps: SessionsDeps,
  input: {
    readonly commandId?: string | undefined;
    readonly id: SessionId;
    readonly requestId: RequestId;
    readonly response: RequestResponse;
  },
) =>
  dispatch(deps, {
    type: "runtime-request.respond",
    commandId: commandIdFor(input.commandId),
    threadId: ThreadId.make(input.id),
    requestId: RuntimeRequestId.make(input.requestId),
    ...(input.response.type === "approval"
      ? { decision: approvalDecisions[input.response.decision] }
      : { answers: input.response.answers }),
  });
