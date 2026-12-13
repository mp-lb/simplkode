import type { ProviderInstanceId } from "@mp-lb/simplkode-contracts";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import {
  type McpInvocationScope,
  requireThreadScope,
} from "../../McpInvocationContext.ts";
import { callerSessionId } from "../callerSessionId.ts";

/** The chat calling a draft tool, and the provider its agent runs on. */
export const draftCaller = (scope: McpInvocationScope, operation: string) =>
  Effect.gen(function* () {
    const sessionId: SessionId = yield* callerSessionId(scope, operation);
    const threadScope = yield* requireThreadScope(scope, operation);
    const providerInstanceId: ProviderInstanceId =
      threadScope.thread.providerInstanceId;
    return { sessionId, providerInstanceId };
  });
