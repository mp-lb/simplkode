import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import {
  type McpInvocationScope,
  requireThreadScope,
} from "../McpInvocationContext.ts";

/** The chat a session or lock tool acts on: always the calling agent's own. */
export const callerSessionId = (
  scope: McpInvocationScope,
  operation: string,
): Effect.Effect<SessionId, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    if (!scope.capabilities.has("orchestration")) {
      return yield* new OrchestratorMcpFailure({
        code: "capability_denied",
        message:
          "This MCP credential does not grant orchestration capabilities.",
      });
    }
    const threadScope = yield* requireThreadScope(scope, operation);
    return SessionId.make(threadScope.thread.threadId);
  });
