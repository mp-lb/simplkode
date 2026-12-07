// Modified from T3 Code: simplkode issues tool server credentials only to its own threads,
// for delegation, so a scope has no outside clients, links or other capabilities.
import {
  type EnvironmentId,
  OrchestratorMcpFailure,
  type ProviderInstanceId,
  type ThreadId,
} from "@mp-lb/simplkode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

export type McpCapability = "orchestration";

export interface McpThreadCaller {
  readonly threadId: ThreadId;
  readonly providerSessionId: string;
  readonly providerInstanceId: ProviderInstanceId;
  /** A delegated child task; its parent owns the work it hands back. */
  readonly subagent?: boolean;
}

export interface McpInvocationScope {
  readonly environmentId: EnvironmentId;
  readonly capabilities: ReadonlySet<McpCapability>;
  readonly issuedAt: number;
  readonly requestNamespace: string;
  readonly thread: McpThreadCaller | undefined;
}

export class McpInvocationContext extends Context.Service<
  McpInvocationContext,
  McpInvocationScope
>()("simplkode/mcp/McpInvocationContext") {}

const threadCallerRequired = (operation: string) =>
  new OrchestratorMcpFailure({
    code: "thread_credential_required",
    message: `${operation} acts as the calling simplkode thread, so it needs an agent running inside simplkode.`,
  });

export type McpThreadInvocationScope = McpInvocationScope & { readonly thread: McpThreadCaller };

export const requireThreadScope = (scope: McpInvocationScope, operation: string) =>
  scope.thread === undefined
    ? Effect.fail(threadCallerRequired(operation))
    : Effect.succeed(scope as McpThreadInvocationScope);
