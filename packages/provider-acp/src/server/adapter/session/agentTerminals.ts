import * as Effect from "effect/Effect";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import {
  type AcpToolCallState,
  applyAcpAgentTerminalUpdate,
  MAX_AGENT_TERMINAL_OUTPUT_CHARS,
} from "../../runtimeModel.ts";
import type { ActiveAcpTurn } from "../sessionState.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionTerminals } from "./terminals.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionToolOutput } from "./toolOutput.ts";

/** Projecting the agent's own terminals onto their tool calls. */
export const makeAcpSessionAgentTerminals = (
  ctx: AcpSessionIds & AcpSessionTerminals & AcpSessionState & AcpSessionToolOutput,
) => {
  const {
    agentTerminalsById,
    emitToolCell,
    sessionScopedId,
    setToolOutputText,
    toolCallIdsByAgentTerminalId,
  } = ctx;
  const projectAgentTerminalUpdate = Effect.fnUntraced(function* (
    notification: EffectAcpSchema.SessionNotification,
    context: ActiveAcpTurn | null,
  ) {
    const update = notification.update;
    if (
      update.sessionUpdate !== "terminal_update" &&
      update.sessionUpdate !== "terminal_output_chunk"
    ) {
      return false;
    }
    const terminalKey = sessionScopedId(notification.sessionId, update.terminalId);
    const next = applyAcpAgentTerminalUpdate(agentTerminalsById.get(terminalKey), update);
    agentTerminalsById.set(terminalKey, next);
    if (context === null || notification.sessionId !== context.nativeThreadId) return true;
    const status =
      next.exitStatus === undefined
        ? ("inProgress" as const)
        : next.exitStatus.exitCode === 0
          ? ("completed" as const)
          : ("failed" as const);
    const embeddedToolCallIds = toolCallIdsByAgentTerminalId.get(terminalKey);
    const linked = embeddedToolCallIds !== undefined && embeddedToolCallIds.size > 0;
    const projectedToolCallIds = linked
      ? [...embeddedToolCallIds]
      : [`acp-agent-terminal:${update.terminalId}`];
    const output = next.output.slice(-MAX_AGENT_TERMINAL_OUTPUT_CHARS);
    for (const toolCallId of projectedToolCallIds) {
      const existing = context.tools.get(toolCallId);
      const seeded: AcpToolCallState =
        existing ??
        ({
          toolCallId,
          kind: "execute",
          title: next.command ?? "Terminal",
          status,
          ...(next.command === undefined ? {} : { command: next.command }),
          data: { toolCallId },
        } satisfies AcpToolCallState);
      yield* emitToolCell.value(
        context,
        setToolOutputText(
          {
            ...seeded,
            // An agent-reported tool owns its status; terminal state only drives the synthetic one.
            status: (linked ? existing?.status : undefined) ?? status,
            ...(next.command === undefined ? {} : { command: next.command }),
          },
          output,
        ),
      );
    }
    return true;
  });
  return { projectAgentTerminalUpdate };
};

export type AcpSessionAgentTerminals = ReturnType<typeof makeAcpSessionAgentTerminals>;
