import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { TurnItem } from "@mp-lb/simplcode-contracts";
import { mcpToolPresentation } from "@mp-lb/simplcode-provider-core/server/mcpToolPresentation";
import {
  type AcpToolCallState,
  extractMcpToolCallIdentity,
  mergeToolCallState,
} from "../../runtimeModel.ts";
import { unknownRecord } from "../../clientPolicy.ts";
import type { ActiveAcpTurn } from "../sessionState.ts";
import {
  buildAcpStandardToolTurnItem,
  completedAtForStatus,
  nodeStatus,
  type ProjectedToolStatus,
  shouldPersistToolUpdate,
  stoppedToolStatus,
  toolStatus,
} from "../tools.ts";
import {
  acpMcpToolCallOutput,
  acpToolCallDiffPatch,
  commandExitCode,
  pathFromToolCall,
  structuredFileChanges,
  textFromUnknown,
} from "../toolResults.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionConfiguration } from "./configuration.ts";
import type { AcpSessionBackgroundTasks } from "./backgroundTasks.ts";
import type { AcpSessionEvents } from "./events.ts";
import type { AcpSessionSubagents } from "./subagents.ts";
import type { AcpSessionBackgroundWork } from "./backgroundWork.ts";
import type { AcpSessionToolOutput } from "./toolOutput.ts";
import type { AcpSessionAssistantText } from "./assistantText.ts";
import type { AcpSessionNativeChildren } from "./nativeChildren.ts";

/** Projecting tool call updates: their turn items, output, background tasks and status. */
export const makeAcpSessionToolCalls = (
  ctx: AcpSessionInput
    & AcpSessionIds
    & AcpSessionState
    & AcpSessionConfiguration
    & AcpSessionBackgroundTasks
    & AcpSessionEvents
    & AcpSessionSubagents
    & AcpSessionBackgroundWork
    & AcpSessionToolOutput
    & AcpSessionAssistantText
    & AcpSessionNativeChildren,
) => {
  const {
    appendToolOutputText,
    applyBackgroundTaskMutationRunning,
    closeTextStream,
    contextUsageBySessionId,
    detachedBackgroundCommandTurn,
    driver,
    emitProviderEvent,
    emitSubagent,
    emitToolCell,
    extractSubagentUpdate,
    flavor,
    followsAgentWorkStateCell,
    handledBackgroundTaskIdsInActiveTurn,
    isMonitorEndNoticeText,
    markSessionCompacted,
    midTurnUnreportedCompletedTaskIds,
    providerNodeId,
    providerTurnItemId,
    rearmDeferredFinalize,
    resolveItemOrdinal,
    setBackgroundTaskRunning,
    setToolOutputText,
    syncNativeChildren,
    toolOutputText,
  } = ctx;
  emitToolCell.value = Effect.fnUntraced(function* (
    context: ActiveAcpTurn,
    incoming: AcpToolCallState,
    projectedStatus?: ProjectedToolStatus,
    rawPayload?: unknown,
  ) {
    if (context.assistant.current?.sourceMessageId == null)
      yield* closeTextStream(context, "assistant");
    if (context.reasoning.current?.sourceMessageId == null)
      yield* closeTextStream(context, "reasoning");
    yield* closeTextStream(context, "user");
    const previous = context.tools.get(incoming.toolCallId);
    const merged = mergeToolCallState(previous, incoming);
    const normalized = flavor.normalizeToolCall?.(merged) ?? merged;
    const backgroundTaskId = flavor.extractBackgroundTaskId?.(normalized);
    const backgroundCommandTaskId =
      flavor.isBackgroundCommandTool?.(normalized) === true
        ? backgroundTaskId
        : previous?.backgroundCommandTaskId;
    if (
      backgroundCommandTaskId !== undefined &&
      !context.backgroundCommands.has(backgroundCommandTaskId)
    ) {
      context.backgroundCommands.set(backgroundCommandTaskId, null);
    }
    const completion =
      context.promptSettled && backgroundCommandTaskId !== undefined
        ? (context.backgroundCommands.get(backgroundCommandTaskId) ?? undefined)
        : undefined;
    // Preserve hydrated output; only a replayed start ACK needs its output restored.
    const toolCall =
      completion === undefined
        ? normalized
        : {
            ...(backgroundTaskId === undefined || completion.output === undefined
              ? normalized
              : setToolOutputText(normalized, completion.output)),
            status: completion.status,
          };
    context.tools.set(
      toolCall.toolCallId,
      backgroundCommandTaskId === undefined
        ? toolCall
        : { ...toolCall, backgroundCommandTaskId },
    );
    // A failure racing Stop needs the provider's cancellation signal before relabeling it.
    const previousStatus = previous === undefined ? undefined : toolStatus(previous.status);
    if (
      context.interrupted &&
      toolCall.status === "failed" &&
      flavor.isCancelledToolCall?.(rawPayload) === true &&
      (previousStatus === undefined ||
        previousStatus === "pending" ||
        previousStatus === "running" ||
        previousStatus === "waiting")
    ) {
      context.stoppedToolCallIds.add(toolCall.toolCallId);
    }
    const stoppedStatus =
      projectedStatus ??
      (toolCall.status === "failed" && context.stoppedToolCallIds.has(toolCall.toolCallId)
        ? "interrupted"
        : undefined);
    if (
      followsAgentWorkStateCell.value &&
      projectedStatus === undefined &&
      flavor.isProvisionalSubagentTool?.(toolCall)
    ) {
      yield* rearmDeferredFinalize(context);
      return;
    }
    if (backgroundTaskId !== undefined) {
      context.toolCallIdsByBackgroundTaskId.set(backgroundTaskId, toolCall.toolCallId);
      if (flavor.isPersistentBackgroundTool?.(toolCall) === true) {
        context.persistentBackgroundTaskIds.add(backgroundTaskId);
      }
      const backgroundStatus = projectedStatus ?? toolStatus(toolCall.status);
      yield* setBackgroundTaskRunning(
        backgroundTaskId,
        backgroundStatus === "pending" || backgroundStatus === "running",
      );
      if (
        !context.promptSettled &&
        backgroundStatus !== "pending" &&
        backgroundStatus !== "running"
      ) {
        yield* Ref.update(handledBackgroundTaskIdsInActiveTurn, (current) =>
          new Set(current).add(backgroundTaskId),
        );
        yield* Ref.update(midTurnUnreportedCompletedTaskIds, (current) => {
          if (!current.has(backgroundTaskId)) return current;
          const next = new Set(current);
          next.delete(backgroundTaskId);
          return next;
        });
      }
    }

    const backgroundCompletions =
      projectedStatus === undefined
        ? (flavor.extractBackgroundTaskCompletion?.(toolCall) ?? [])
        : [];
    let hydratedRegisteredMonitor = false;
    for (const backgroundCompletion of backgroundCompletions) {
      yield* applyBackgroundTaskMutationRunning(backgroundCompletion);
      if (backgroundCompletion.status !== "running") {
        yield* Ref.update(handledBackgroundTaskIdsInActiveTurn, (current) =>
          new Set(current).add(backgroundCompletion.taskId),
        );
        yield* Ref.update(midTurnUnreportedCompletedTaskIds, (current) => {
          if (!current.has(backgroundCompletion.taskId)) return current;
          const next = new Set(current);
          next.delete(backgroundCompletion.taskId);
          return next;
        });
      }
      if (backgroundCompletion.status !== "running") {
        context.awaitingBackgroundHydration.delete(backgroundCompletion.taskId);
      }
      const owner = context.toolCallIdsByBackgroundTaskId.has(backgroundCompletion.taskId)
        ? context
        : ((yield* detachedBackgroundCommandTurn(backgroundCompletion.taskId)) ?? context);
      const targetToolCallId = owner.toolCallIdsByBackgroundTaskId.get(
        backgroundCompletion.taskId,
      );
      if (targetToolCallId !== undefined) {
        hydratedRegisteredMonitor = true;
      }
      const target =
        targetToolCallId !== undefined ? owner.tools.get(targetToolCallId) : undefined;
      if (target !== undefined && target.toolCallId !== toolCall.toolCallId) {
        const nextStatus =
          backgroundCompletion.status === "running"
            ? ("inProgress" as const)
            : backgroundCompletion.status === "failed"
              ? ("failed" as const)
              : ("completed" as const);
        const hydrated =
          backgroundCompletion.appendOutput.length > 0
            ? isMonitorEndNoticeText(toolOutputText(target)) ||
              toolOutputText(target).trim().length === 0
              ? setToolOutputText(
                  { ...target, status: nextStatus },
                  backgroundCompletion.appendOutput,
                )
              : appendToolOutputText(
                  { ...target, status: nextStatus },
                  backgroundCompletion.appendOutput,
                )
            : { ...target, status: nextStatus };
        // BackgroundTaskStarted normalization can reopen this row, so keep the
        // completion for settlement when no task_completed recorded one.
        if (
          backgroundCompletion.status !== "running" &&
          owner.backgroundCommands.get(backgroundCompletion.taskId) === null
        ) {
          owner.backgroundCommands.set(backgroundCompletion.taskId, {
            status: backgroundCompletion.status,
            output: toolOutputText(hydrated),
          });
        }
        yield* emitToolCell.value(owner, hydrated);
      }
    }

    // Monitor TaskOutput resembles subagent hydration; do not invent a subagent.
    const subagentUpdate = hydratedRegisteredMonitor
      ? undefined
      : extractSubagentUpdate(toolCall);
    if (subagentUpdate !== undefined) {
      yield* emitSubagent(
        context,
        stoppedStatus === "interrupted" && subagentUpdate.status === "failed"
          ? { ...subagentUpdate, status: "interrupted" }
          : subagentUpdate,
      );
      if (followsAgentWorkStateCell.value) yield* syncNativeChildren(context);
      if (subagentUpdate.suppressNormalTool !== false) {
        yield* rearmDeferredFinalize(context);
        return;
      }
    }
    if (
      stoppedStatus === undefined &&
      !shouldPersistToolUpdate(
        context,
        toolCall.toolCallId,
        previous,
        toolCall,
        merged.status,
      )
    ) {
      yield* rearmDeferredFinalize(context);
      return;
    }
    const status =
      stoppedStatus ??
      (flavor.isCancelledToolCall === undefined
        ? stoppedToolStatus(context, toolCall)
        : undefined) ??
      toolStatus(toolCall.status);
    const now = yield* DateTime.now;
    const nativeItemId = `${context.nativeThreadId}:tool:${toolCall.toolCallId}`;
    const ordinal = yield* resolveItemOrdinal(context, nativeItemId);
    const nodeId = providerNodeId(nativeItemId);
    const turnItemId = providerTurnItemId(nativeItemId);
    const nativeItemRef = {
      driver,
      nativeId: toolCall.toolCallId,
      strength: "strong" as const,
    };
    const startedAt = context.toolStartedAt.get(toolCall.toolCallId) ?? now;
    context.toolStartedAt.set(toolCall.toolCallId, startedAt);
    const completedAt = completedAtForStatus(status, now);
    const title = toolCall.title ?? null;
    yield* emitProviderEvent({
      type: "node.updated",
      driver,
      node: {
        id: nodeId,
        threadId: context.input.threadId,
        runId: context.input.runId,
        parentNodeId: context.input.rootNodeId,
        rootNodeId: context.input.rootNodeId,
        kind: "tool_call",
        status: nodeStatus(status),
        countsForRun: true,
        providerThreadId: context.input.providerThread.id,
        providerTurnId: context.providerTurnId,
        nativeItemRef,
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt,
        completedAt,
      },
    });

    const base = {
      id: turnItemId,
      threadId: context.input.threadId,
      runId: context.input.runId,
      nodeId,
      providerThreadId: context.input.providerThread.id,
      providerTurnId: context.providerTurnId,
      nativeItemRef,
      parentItemId: null,
      ordinal,
      status,
      title,
      startedAt,
      completedAt,
      updatedAt: now,
    } as const;
    const rawInput = toolCall.data.rawInput;
    const rawOutput = toolCall.data.rawOutput ?? toolCall.data.content;
    const changes = structuredFileChanges(toolCall);
    const path = changes[0]?.path ?? pathFromToolCall(toolCall);
    const diffText =
      acpToolCallDiffPatch(toolCall.data.content) ?? textFromUnknown(rawOutput);
    const rawInputRecord = unknownRecord(rawInput);
    const inputVariant =
      typeof rawInputRecord?.variant === "string"
        ? rawInputRecord.variant.trim().toLowerCase()
        : "";
    const rawOutputRecord = unknownRecord(rawOutput);
    const outputCommand =
      typeof rawOutputRecord?.command === "string" &&
      rawOutputRecord.command.trim().length > 0
        ? rawOutputRecord.command.trim()
        : undefined;
    const monitorCommand =
      (typeof rawInputRecord?.command === "string" && rawInputRecord.command.trim().length > 0
        ? rawInputRecord.command.trim()
        : undefined) ?? outputCommand;
    const outputIsBashResult =
      typeof rawOutputRecord?.type === "string" &&
      rawOutputRecord.type.trim().toLowerCase() === "bash" &&
      commandExitCode(rawOutput) !== undefined;
    const projectAsCommandExecution = inputVariant === "monitor" || outputIsBashResult;
    const mcpIdentity = extractMcpToolCallIdentity(toolCall);
    let turnItem: TurnItem;
    if (toolCall.toolCallId.startsWith("acp-compaction:")) {
      const summary =
        (status === "failed" ? textFromUnknown(toolCall.data.compactionError) : undefined) ||
        textFromUnknown(rawOutput);
      turnItem = {
        ...base,
        type: "compaction",
        driver,
        ...(summary === undefined ? {} : { summary }),
        ...(context.contextUsage?.usedTokens === undefined
          ? {}
          : { beforeTokenCount: context.contextUsage.usedTokens }),
      };
      if (status === "completed") {
        context.contextUsage = null;
        yield* Ref.update(contextUsageBySessionId, (current) => {
          const updated = new Map(current);
          updated.delete(context.nativeThreadId);
          return updated;
        });
        // A completion projected at turn end must not swallow the agent's later real one.
        yield* markSessionCompacted(
          context.nativeThreadId,
          projectedStatus === undefined
            ? toolCall.toolCallId.slice("acp-compaction:".length)
            : undefined,
        );
      }
    } else if (mcpIdentity !== undefined) {
      const toolName = `${mcpIdentity.server}.${mcpIdentity.tool}`;
      const input =
        mcpIdentity.input ?? unknownRecord(rawInputRecord?.arguments) ?? rawInputRecord ?? {};
      const output = rawOutput === undefined ? undefined : acpMcpToolCallOutput(rawOutput);
      turnItem = {
        ...base,
        title: null,
        ...mcpToolPresentation({
          serverName: mcpIdentity.server,
          toolName: mcpIdentity.tool,
          source: unknownRecord(
            (unknownRecord(rawOutputRecord?.result) ?? rawOutputRecord)?._meta,
          )?.source,
        }),
        type: "dynamic_tool",
        toolName,
        input,
        ...(output === undefined ? {} : { output }),
      };
      yield* emitProviderEvent({ type: "turn_item.updated", driver, turnItem });
      yield* rearmDeferredFinalize(context);
      return;
    } else {
      turnItem = buildAcpStandardToolTurnItem({
        base,
        toolCall,
        status,
        title,
        rawInput,
        rawInputRecord,
        rawOutput,
        changes,
        path,
        diffText,
        monitorCommand,
        projectAsCommandExecution,
        inputVariant,
      });
    }
    yield* emitProviderEvent({ type: "turn_item.updated", driver, turnItem });
    yield* rearmDeferredFinalize(context);
  });
  return {};
};
