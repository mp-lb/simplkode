import * as Effect from "effect/Effect";
import * as Scope from "effect/Scope";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import type { AcpAgentTerminalState } from "../../runtimeModel.ts";
import { type AcpClientTerminals, makeAcpClientTerminals } from "../../clientTerminals.ts";
import { acpThreadEnvironment, type PendingTerminalEnvironment } from "../threads.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";

/**
 * Terminals: the environment each native session's terminals get, the client terminals the
 * agent runs, and terminals embedded in tool calls.
 */
export const makeAcpSessionTerminals = Effect.fnUntraced(function* (
  ctx: AcpSessionInput & AcpSessionIds,
) {
  const { childProcessSpawner, input, options, sessionScope, sessionScopedId } = ctx;
  const terminalEnvironmentBySessionId = new Map<string, NodeJS.ProcessEnv>();
  let pendingTerminalEnvironment: PendingTerminalEnvironment | null = {
    environment: acpThreadEnvironment(input.threadId),
    claimUnknownSession: input.initialNativeThreadId === undefined,
    sessionId: input.initialNativeThreadId ?? null,
  };
  const prepareTerminalEnvironment = (
    environment: NodeJS.ProcessEnv | undefined,
    sessionId?: string,
  ): void => {
    pendingTerminalEnvironment = {
      environment,
      claimUnknownSession: false,
      sessionId: sessionId ?? null,
    };
  };
  const prepareClaimableTerminalEnvironment = (
    environment: NodeJS.ProcessEnv | undefined,
  ): void => {
    pendingTerminalEnvironment = {
      environment,
      claimUnknownSession: true,
      sessionId: null,
    };
  };
  const rememberTerminalEnvironment = (
    sessionId: string,
    environment: NodeJS.ProcessEnv | undefined,
  ): void => {
    pendingTerminalEnvironment = null;
    if (environment === undefined) {
      terminalEnvironmentBySessionId.delete(sessionId);
    } else {
      terminalEnvironmentBySessionId.set(sessionId, environment);
    }
  };
  const clientTerminals: AcpClientTerminals | undefined =
    options.clientTerminals === undefined
      ? undefined
      : yield* makeAcpClientTerminals({
          defaultCwd: input.runtimePolicy.cwd ?? process.cwd(),
          environment: options.clientTerminals.environment,
          shellCommands: options.clientTerminals.shellCommands,
          environmentForSession: (sessionId) => {
            const remembered = terminalEnvironmentBySessionId.get(sessionId);
            if (remembered !== undefined) return remembered;
            if (pendingTerminalEnvironment === null) return undefined;
            if (
              pendingTerminalEnvironment.sessionId === null &&
              pendingTerminalEnvironment.claimUnknownSession
            ) {
              pendingTerminalEnvironment = {
                ...pendingTerminalEnvironment,
                sessionId,
              };
            }
            return pendingTerminalEnvironment.sessionId === sessionId
              ? pendingTerminalEnvironment.environment
              : undefined;
          },
        }).pipe(
          Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, childProcessSpawner),
        );
  if (clientTerminals !== undefined) {
    yield* Scope.addFinalizer(sessionScope, clientTerminals.disposeAll);
  }
  const embeddedTerminalsByToolCallId = new Map<
    string,
    {
      readonly sessionId: string;
      readonly terminalIds: ReadonlyArray<string>;
      readonly toolCallId: string;
    }
  >();
  const toolCallIdsByAgentTerminalId = new Map<string, Set<string>>();
  const agentTerminalsById = new Map<string, AcpAgentTerminalState>();
  const rememberEmbeddedTerminals = (input: {
    readonly sessionId: string;
    readonly toolCallId: string;
    readonly terminalIds: ReadonlyArray<string>;
  }): void => {
    const toolCallKey = sessionScopedId(input.sessionId, input.toolCallId);
    for (const terminalId of embeddedTerminalsByToolCallId.get(toolCallKey)?.terminalIds ??
      []) {
      const terminalKey = sessionScopedId(input.sessionId, terminalId);
      const toolCallIds = toolCallIdsByAgentTerminalId.get(terminalKey);
      toolCallIds?.delete(input.toolCallId);
      if (toolCallIds?.size === 0) toolCallIdsByAgentTerminalId.delete(terminalKey);
    }
    embeddedTerminalsByToolCallId.delete(toolCallKey);
    embeddedTerminalsByToolCallId.set(toolCallKey, {
      sessionId: input.sessionId,
      terminalIds: input.terminalIds,
      toolCallId: input.toolCallId,
    });
    for (const terminalId of input.terminalIds) {
      const terminalKey = sessionScopedId(input.sessionId, terminalId);
      const toolCallIds = toolCallIdsByAgentTerminalId.get(terminalKey) ?? new Set<string>();
      toolCallIds.add(input.toolCallId);
      toolCallIdsByAgentTerminalId.set(terminalKey, toolCallIds);
    }
    for (const oldest of embeddedTerminalsByToolCallId.keys()) {
      if (embeddedTerminalsByToolCallId.size <= 256) break;
      const remembered = embeddedTerminalsByToolCallId.get(oldest);
      if (remembered === undefined) continue;
      for (const terminalId of remembered.terminalIds) {
        const terminalKey = sessionScopedId(remembered.sessionId, terminalId);
        const toolCallIds = toolCallIdsByAgentTerminalId.get(terminalKey);
        toolCallIds?.delete(remembered.toolCallId);
        if (toolCallIds?.size === 0) toolCallIdsByAgentTerminalId.delete(terminalKey);
      }
      embeddedTerminalsByToolCallId.delete(oldest);
    }
  };
  return {
    terminalEnvironmentBySessionId,
    prepareTerminalEnvironment,
    prepareClaimableTerminalEnvironment,
    rememberTerminalEnvironment,
    clientTerminals,
    embeddedTerminalsByToolCallId,
    toolCallIdsByAgentTerminalId,
    agentTerminalsById,
    rememberEmbeddedTerminals,
  };
});

export type AcpSessionTerminals = Effect.Success<ReturnType<typeof makeAcpSessionTerminals>>;
