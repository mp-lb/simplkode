import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Ref from "effect/Ref";
import * as SubscriptionRef from "effect/SubscriptionRef";
import * as EffectAcpErrors from "@mp-lb/simplkode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import {
  acpContentBlockDisplayText,
  type AcpToolCallState,
  embeddedTerminalIdsFromSessionUpdate,
  parseSessionUpdateEvent,
  sessionUpdateIsReplay,
} from "../../runtimeModel.ts";
import { acpChangedPathsOfToolCall, mergeAcpChangedPaths } from "../../clientPolicy.ts";
import { resolveEmbeddedTerminalContent } from "../../clientTerminals.ts";
import { acpSubagentStatusIsTerminal } from "../subagents.ts";
import { appendToolContentText, textFromUnknown } from "../toolResults.ts";
import {
  acpCarryoverTerminalShouldClearContinuation,
  acpIsProviderContinuationMessage,
  acpRootSessionUpdateIngestsOutput,
} from "../wakes.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionTerminals } from "./terminals.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionConfiguration } from "./configuration.ts";
import type { AcpSessionTransport } from "./transport.ts";
import type { AcpSessionBackgroundTasks } from "./backgroundTasks.ts";
import type { AcpSessionEvents } from "./events.ts";
import type { AcpSessionSubagentTranscripts } from "./subagentTranscripts.ts";
import type { AcpSessionSubagents } from "./subagents.ts";
import type { AcpSessionBackgroundWork } from "./backgroundWork.ts";
import type { AcpSessionToolOutput } from "./toolOutput.ts";
import type { AcpSessionWakes } from "./wakes.ts";
import type { AcpSessionAssistantText } from "./assistantText.ts";
import type { AcpSessionNativeChildren } from "./nativeChildren.ts";
import type { AcpSessionTurns } from "./turns.ts";
import type { AcpSessionIdle } from "./idle.ts";
import type { AcpSessionAgentRequests } from "./agentRequests.ts";
import type { AcpSessionPlans } from "./plans.ts";
import type { AcpSessionHistory } from "./history.ts";
import type { AcpSessionAgentTerminals } from "./agentTerminals.ts";
import type { AcpSessionCarryover } from "./carryover.ts";

/**
 * Translating ACP session updates into provider events: messages, thinking, tools, plans,
 * subagents and usage.
 */
export const makeAcpSessionUpdates = (
  ctx: AcpSessionInput
    & AcpSessionTerminals
    & AcpSessionState
    & AcpSessionConfiguration
    & AcpSessionTransport
    & AcpSessionBackgroundTasks
    & AcpSessionEvents
    & AcpSessionSubagentTranscripts
    & AcpSessionSubagents
    & AcpSessionBackgroundWork
    & AcpSessionToolOutput
    & AcpSessionWakes
    & AcpSessionAssistantText
    & AcpSessionNativeChildren
    & AcpSessionTurns
    & AcpSessionIdle
    & AcpSessionAgentRequests
    & AcpSessionPlans
    & AcpSessionHistory
    & AcpSessionAgentTerminals
    & AcpSessionCarryover,
) => {
  const {
    activeSessionId,
    activeTurn,
    advertisedCommandNames,
    agentWorkCell,
    appendText,
    appendToolOutputText,
    applyBackgroundTaskMutationRunning,
    applyFinalizedActiveTurnSubagentTerminalCell,
    applyLateBackgroundMutation,
    bufferPostSettleWake,
    carryoverSubagents,
    clearMidTurnUnreportedTaskIds,
    clientTerminals,
    contextUsageBySessionId,
    continuationRequested,
    emitNotice,
    emitPlan,
    emitProviderRetry,
    emitSubagent,
    emitToolCell,
    extractSubagentUpdate,
    finalizeTurn,
    flavor,
    followNativeChild,
    followsAgentWorkStateCell,
    handledBackgroundTaskIdsInActiveTurn,
    hasDeferredBackgroundWork,
    idleReportedSubagents,
    markAwaitingBackgroundHydration,
    markPendingInjectedReport,
    markSessionCompacted,
    midTurnUnreportedCompletedTaskIds,
    nativeMetadataBySessionId,
    notePromptProgress,
    offerContinuationRun,
    projectAgentTerminalUpdate,
    projectDetachedBackgroundCommand,
    projectExtractedContextUsage,
    projectSubagentNotification,
    projectSubagentTool,
    publishProviderThreadState,
    publishSessionConfiguration,
    rearmDeferredFinalize,
    recordLoadedHistory,
    rememberEmbeddedTerminals,
    replaceText,
    runRuntimeCallbackAtGeneration,
    runtimeCell,
    setToolOutputText,
    settleIdleWork,
    steerInjection,
    stoppedRunQuarantine,
    suppressPostSettleMonitorPrompt,
    updateCarryoverSubagentStatus,
    wakeBuffer,
  } = ctx;
  const handleSessionUpdate = Effect.fnUntraced(function* (
    notification: EffectAcpSchema.SessionNotification,
  ) {
    const context = yield* Ref.get(activeTurn);
    const update = notification.update;
    if (
      followsAgentWorkStateCell.value &&
      flavor.extractSubagentSessionEvent !== undefined &&
      notification.sessionId !== (yield* Ref.get(activeSessionId)) &&
      (yield* Ref.get(stoppedRunQuarantine))
    )
      return;
    yield* projectExtractedContextUsage(notification, true);
    if (yield* projectAgentTerminalUpdate(notification, context)) return;
    if (yield* projectDetachedBackgroundCommand(notification, context)) return;
    if (flavor.replyEndsWithUsageUpdate === true) {
      if (context === null) {
        // A reply can end before its continuation run starts; replay its end with its output.
        if (
          update.sessionUpdate === "usage_update" &&
          (yield* Ref.get(wakeBuffer)).length > 0
        ) {
          yield* Ref.update(wakeBuffer, (current) => [...current, notification]);
        }
      } else if (context.nativeThreadId === notification.sessionId) {
        if (update.sessionUpdate === "usage_update") {
          context.replyOpen = false;
          if (context.promptSettled) yield* idleReportedSubagents(context);
          yield* rearmDeferredFinalize(context);
        } else if (acpRootSessionUpdateIngestsOutput(notification)) {
          context.replyOpen = true;
        }
      }
    }
    if (
      update.sessionUpdate === "usage_update" ||
      update.sessionUpdate === "session_info_update"
    ) {
      const stateEvent = parseSessionUpdateEvent(notification).events.find(
        (event) => event._tag === "UsageUpdated" || event._tag === "SessionInfoUpdated",
      );
      if (stateEvent === undefined) return;
      if (stateEvent._tag === "UsageUpdated") {
        yield* Ref.update(contextUsageBySessionId, (current) =>
          new Map(current).set(notification.sessionId, stateEvent.usage),
        );
        if (context?.nativeThreadId === notification.sessionId) {
          context.contextUsage = stateEvent.usage;
        }
      } else {
        const metadata = yield* Ref.modify(nativeMetadataBySessionId, (current) => {
          const merged = {
            ...current.get(notification.sessionId),
            ...stateEvent.metadata,
          };
          return [merged, new Map(current).set(notification.sessionId, merged)] as const;
        });
        if (context?.nativeThreadId === notification.sessionId) {
          context.nativeMetadata = metadata;
        }
      }
      yield* publishProviderThreadState(notification.sessionId, context);
      return;
    }
    if (yield* followNativeChild(notification, context)) return;
    if (
      followsAgentWorkStateCell.value &&
      !(yield* Ref.get(stoppedRunQuarantine)) &&
      notification.sessionId === (yield* Ref.get(activeSessionId))
    ) {
      if (update.sessionUpdate === "state_update") agentWorkCell.value = update;
      if (
        update.sessionUpdate === "user_message" ||
        update.sessionUpdate === "user_message_chunk"
      ) {
        agentWorkCell.value = { sessionUpdate: "state_update", state: "running" };
        if (context !== null) {
          context.workAccepted = true;
          if (!context.finalized) return;
        }
      }
      if (
        context !== null &&
        update.sessionUpdate === "state_update" &&
        update.state === "idle"
      ) {
        yield* settleIdleWork(context);
      } else if (
        context === null &&
        !(yield* Ref.get(stoppedRunQuarantine)) &&
        (acpRootSessionUpdateIngestsOutput(notification) ||
          update.sessionUpdate === "user_message" ||
          update.sessionUpdate === "user_message_chunk" ||
          (update.sessionUpdate === "state_update" && update.state === "running"))
      ) {
        yield* Ref.update(wakeBuffer, (current) => [...current, notification]);
        yield* offerContinuationRun(notification.sessionId);
        return;
      }
    }
    if (
      context?.finalized === true &&
      (yield* applyFinalizedActiveTurnSubagentTerminalCell.value(context, notification))
    ) {
      return;
    }
    if (
      context !== null &&
      context.finalized &&
      (yield* Ref.get(handledBackgroundTaskIdsInActiveTurn)).size > 0 &&
      (yield* Ref.get(midTurnUnreportedCompletedTaskIds)).size === 0 &&
      (update.sessionUpdate === "agent_message_chunk" ||
        update.sessionUpdate === "agent_thought_chunk")
    ) {
      yield* Ref.set(suppressPostSettleMonitorPrompt, true);
      return;
    }
    if (
      context !== null &&
      (yield* Ref.get(suppressPostSettleMonitorPrompt)) &&
      (update.sessionUpdate === "agent_message_chunk" ||
        update.sessionUpdate === "agent_thought_chunk")
    ) {
      return;
    }
    if (
      context?.finalized === true &&
      update.sessionUpdate === "user_message_chunk" &&
      update.content.type === "text"
    ) {
      const mutations = flavor.extractBackgroundToolMutation?.(update.content.text) ?? [];
      for (const mutation of mutations) {
        yield* applyLateBackgroundMutation(notification.sessionId, mutation);
      }
      return;
    }
    if (context === null) {
      if (yield* Ref.get(stoppedRunQuarantine)) {
        return;
      }
      const bufferOutcome = yield* bufferPostSettleWake(notification);
      // Completed roots retain subscribers and can project terminals now; interrupted roots may lack runId ownership.
      const carryover = yield* Ref.get(carryoverSubagents);
      const rootTerminalCanStillProject =
        carryover !== null &&
        carryover.sessionId === (yield* Ref.get(activeSessionId)) &&
        carryover.projectsLateTerminals;
      const projectCarryover = rootTerminalCanStillProject;
      let carryoverTerminalized = false;
      if (
        flavor.extractSubagentUpdate !== undefined &&
        (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update")
      ) {
        for (const event of parseSessionUpdateEvent(notification).events) {
          if (event._tag !== "ToolCallUpdated") continue;
          const toolCall = flavor.normalizeToolCall?.(event.toolCall) ?? event.toolCall;
          const subagentUpdate = extractSubagentUpdate(toolCall);
          if (subagentUpdate === undefined) continue;
          if (!acpSubagentStatusIsTerminal(subagentUpdate.status)) {
            continue;
          }
          if (
            yield* updateCarryoverSubagentStatus(
              subagentUpdate.nativeTaskId,
              subagentUpdate.status,
              subagentUpdate.result,
              { project: projectCarryover },
            )
          ) {
            carryoverTerminalized = true;
          }
          if (
            subagentUpdate.childSessionId !== null &&
            (yield* updateCarryoverSubagentStatus(
              subagentUpdate.childSessionId,
              subagentUpdate.status,
              subagentUpdate.result,
              { project: projectCarryover },
            ))
          ) {
            carryoverTerminalized = true;
          }
        }
      }
      if (
        update.sessionUpdate === "user_message_chunk" &&
        update.content.type === "text" &&
        flavor.extractSubagentEndNotice !== undefined
      ) {
        const notice = flavor.extractSubagentEndNotice(update.content.text);
        if (
          notice !== undefined &&
          (yield* updateCarryoverSubagentStatus(
            notice.childSessionId,
            notice.status,
            undefined,
            {
              project: projectCarryover,
            },
          ))
        ) {
          carryoverTerminalized = true;
        }
      }
      const continuationOffered = bufferOutcome.offerContinuation
        ? yield* offerContinuationRun(notification.sessionId)
        : false;
      const wakeOutcome = { ...bufferOutcome, continuationOffered };
      if (carryoverTerminalized && !wakeOutcome.buffered) {
        if (
          acpCarryoverTerminalShouldClearContinuation({
            continuationOffered: wakeOutcome.continuationOffered,
            wakeBufferLength: (yield* Ref.get(wakeBuffer)).length,
          })
        ) {
          yield* Ref.set(continuationRequested, false);
        }
        return;
      }
      if (wakeOutcome.stopProcessing) {
        return;
      }
      yield* recordLoadedHistory(notification, true);
      return;
    }
    if (context.finalized) return;
    const rootSessionId = yield* Ref.get(activeSessionId);
    if (notification.sessionId !== rootSessionId) {
      if (context.finalized) return;
      if (flavor.extractSubagentUpdate === undefined) return;
      const subagent = context.subagentsBySessionId.get(notification.sessionId);
      if (
        update.sessionUpdate === "tool_call" ||
        update.sessionUpdate === "tool_call_update"
      ) {
        if (subagent === undefined) return;
        const nativeTaskId =
          subagent.task.nativeTaskRef?.nativeId ?? String(subagent.task.id);
        for (const event of parseSessionUpdateEvent(notification).events) {
          if (event._tag !== "ToolCallUpdated") continue;
          const toolCall = flavor.normalizeToolCall?.(event.toolCall) ?? event.toolCall;
          const subagentUpdate = extractSubagentUpdate(toolCall);
          if (subagentUpdate !== undefined) {
            if (
              subagentUpdate.nativeTaskId === nativeTaskId ||
              subagentUpdate.childSessionId === notification.sessionId
            ) {
              yield* emitSubagent(context, subagentUpdate);
            }
            continue;
          }
          yield* projectSubagentTool(
            subagent,
            notification.sessionId,
            toolCall,
            undefined,
            context,
          );
        }
        return;
      }
      if (update.sessionUpdate === "tool_call_content_chunk") {
        if (subagent !== undefined)
          yield* projectSubagentTool(
            subagent,
            notification.sessionId,
            update,
            undefined,
            context,
          );
        return;
      }
      const isDisplayableAssistantUpdate =
        (update.sessionUpdate === "agent_message_chunk" &&
          acpContentBlockDisplayText(update.content) !== undefined) ||
        (update.sessionUpdate === "agent_message" && update.content !== undefined);
      if (!isDisplayableAssistantUpdate) {
        return;
      }
      if (subagent !== undefined) {
        yield* projectSubagentNotification(subagent, notification, context);
        return;
      }
      const buffered = context.pendingSubagentNotifications.get(notification.sessionId) ?? [];
      buffered.push(notification);
      context.pendingSubagentNotifications.set(notification.sessionId, buffered);
      return;
    }
    // The activeSessionId yield may let idle/prompt settlement finalize this context.
    if (context.finalized) return;
    if (
      context.promptSettled &&
      !acpIsProviderContinuationMessage(context.input.message) &&
      flavor.isProviderWakeNotification?.(notification) === true
    ) {
      if (hasDeferredBackgroundWork(context)) {
        yield* Ref.update(wakeBuffer, (current) => [...current, notification]);
        return;
      }
      yield* finalizeTurn(context, context.promptSettledStatus ?? "completed");
      const wake = yield* bufferPostSettleWake(notification);
      if (wake.offerContinuation) {
        yield* offerContinuationRun(notification.sessionId);
      }
      return;
    }
    if (
      update.sessionUpdate !== "tool_call_update" &&
      update.sessionUpdate !== "plan" &&
      update.sessionUpdate !== "plan_update" &&
      update.sessionUpdate !== "plan_removed" &&
      acpRootSessionUpdateIngestsOutput(notification)
    ) {
      yield* emitProviderRetry(context, "completed");
    }
    if (
      context.outgoingPrompt !== undefined &&
      (update.sessionUpdate === "user_message" ||
        update.sessionUpdate === "user_message_chunk")
    ) {
      // ACP v2 prompt acknowledgments lack a messageId; correlate one full echo by content.
      if (
        context.consumedPromptMessageId === undefined &&
        update.sessionUpdate === "user_message" &&
        Equal.equals(update.content, context.outgoingPrompt)
      ) {
        context.consumedPromptMessageId = update.messageId;
      }
      if (
        context.consumedPromptMessageId !== undefined &&
        context.consumedPromptMessageId === update.messageId
      )
        return;
    }
    switch (update.sessionUpdate) {
      case "state_update": {
        const toolCallId = `${context.nativeTurnId}:requires-action`;
        const existing = context.tools.get(toolCallId);
        if (update.state === "requires_action") {
          yield* emitToolCell.value(context, {
            toolCallId,
            kind: "other",
            title: "Action required",
            status: "requiresAction",
            data: { state: "requires_action" },
          });
        } else if (existing?.status === "requiresAction") {
          yield* emitToolCell.value(context, {
            ...existing,
            status: "completed",
            data: { ...existing.data, state: update.state },
          });
        }
        break;
      }
      case "agent_message_chunk": {
        const text = acpContentBlockDisplayText(update.content);
        if (text !== undefined) {
          const startsNewAssistantSegment = context.assistant.current === null;
          if (context.pendingInjectedReport.size > 0) {
            const reportedTaskIds = [...context.pendingInjectedReport];
            context.pendingInjectedReport.clear();
            yield* clearMidTurnUnreportedTaskIds(reportedTaskIds);
          } else if (
            startsNewAssistantSegment &&
            context.promptSettled &&
            (yield* Ref.get(midTurnUnreportedCompletedTaskIds)).size > 0
          ) {
            context.earlyInjectedReportObserved = true;
          }
          yield* appendText(context, "assistant", text, update.messageId);
        }
        break;
      }
      case "agent_thought_chunk": {
        const text = acpContentBlockDisplayText(update.content);
        if (text !== undefined) {
          yield* appendText(context, "reasoning", text, update.messageId);
        }
        break;
      }
      case "user_message":
      case "agent_message":
      case "agent_thought": {
        if (update.content === undefined) break;
        const text = (update.content ?? [])
          .flatMap((content) => {
            const display = acpContentBlockDisplayText(content);
            return display === undefined ? [] : [display];
          })
          .join("\n");
        yield* replaceText(
          context,
          update.sessionUpdate === "user_message"
            ? "user"
            : update.sessionUpdate === "agent_message"
              ? "assistant"
              : "reasoning",
          text,
          update.messageId,
        );
        break;
      }
      case "tool_call_content_chunk": {
        const text =
          update.content.type === "content"
            ? acpContentBlockDisplayText(update.content.content)
            : update.content.type === "diff"
              ? "changes" in update.content
                ? update.content.patch?.text
                : update.content.newText
              : undefined;
        // A diff chunk names files the call changes; the tracked call keeps them for policy.
        const chunkPaths = acpChangedPathsOfToolCall({ content: [update.content] });
        const namesPaths = chunkPaths === "unknown" || chunkPaths.length > 0;
        if (text !== undefined || namesPaths) {
          const stored: AcpToolCallState = context.tools.get(update.toolCallId) ?? {
            toolCallId: update.toolCallId,
            status: "inProgress" as const,
            data: { toolCallId: update.toolCallId },
          };
          const previous = namesPaths
            ? {
                ...stored,
                changedPaths: mergeAcpChangedPaths(stored.changedPaths, chunkPaths),
              }
            : stored;
          // Text chunks extend the content list so a later content replacement still shows.
          yield* emitToolCell.value(
            context,
            text === undefined
              ? previous
              : update.content.type === "content" && previous.data.rawOutput === undefined
                ? {
                    ...previous,
                    data: {
                      ...previous.data,
                      content: appendToolContentText(previous.data.content, text),
                    },
                  }
                : previous.data.rawOutput === undefined
                  ? setToolOutputText(
                      previous,
                      `${textFromUnknown(previous.data.content) ?? ""}${text}`,
                    )
                  : appendToolOutputText(previous, text),
          );
        }
        break;
      }
      case "compaction_summary_chunk": {
        const text = acpContentBlockDisplayText(update.content);
        if (text !== undefined) {
          const toolCallId = `acp-compaction:${update.compactionId}`;
          const previous = context.tools.get(toolCallId) ?? {
            toolCallId,
            kind: "think",
            title: "Compact context",
            status: "inProgress" as const,
            data: { toolCallId },
          };
          yield* emitToolCell.value(context, appendToolOutputText(previous, text));
        }
        break;
      }
      case "user_message_chunk": {
        if (update.content.type === "text" && flavor.extractBackgroundToolMutation) {
          const mutations = flavor.extractBackgroundToolMutation(update.content.text);
          const terminalTaskIds = mutations
            .filter((mutation) => mutation.status !== "running")
            .map((mutation) => mutation.taskId);
          const reportArrivedBeforeNotice =
            context.earlyInjectedReportObserved && terminalTaskIds.length > 0;
          if (reportArrivedBeforeNotice) {
            context.earlyInjectedReportObserved = false;
            yield* clearMidTurnUnreportedTaskIds(terminalTaskIds);
          }
          for (const mutation of mutations) {
            const toolCallId = context.toolCallIdsByBackgroundTaskId.get(mutation.taskId);
            const previous =
              toolCallId !== undefined ? context.tools.get(toolCallId) : undefined;
            if (previous !== undefined) {
              let nextStatus =
                mutation.status === "running"
                  ? ("inProgress" as const)
                  : mutation.status === "failed"
                    ? ("failed" as const)
                    : ("completed" as const);
              if (nextStatus !== "inProgress") {
                yield* markAwaitingBackgroundHydration(context, mutation.taskId);
                nextStatus = "inProgress";
              }
              yield* emitToolCell.value(
                context,
                appendToolOutputText(
                  { ...previous, status: nextStatus },
                  mutation.appendOutput,
                ),
              );
            }
            yield* applyBackgroundTaskMutationRunning(mutation);
            if (mutation.status !== "running" && !reportArrivedBeforeNotice) {
              yield* markPendingInjectedReport(context, mutation.taskId);
            }
          }
        }
        if (update.content.type === "text" && flavor.extractSubagentEndNotice) {
          const notice = flavor.extractSubagentEndNotice(update.content.text);
          const subagent =
            notice !== undefined
              ? context.subagentsBySessionId.get(notice.childSessionId)
              : undefined;
          if (
            notice !== undefined &&
            subagent !== undefined &&
            (subagent.task.status === "running" || subagent.task.status === "pending")
          ) {
            // Agents may answer without hydrating output; finish the subagent so deferred finalize can close.
            yield* emitSubagent(context, {
              nativeTaskId: subagent.task.nativeTaskRef?.nativeId ?? notice.childSessionId,
              prompt: subagent.task.prompt,
              title: subagent.task.title,
              model: subagent.task.model,
              status: notice.status,
              childSessionId: notice.childSessionId,
              result: null,
              suppressNormalTool: true,
            });
          }
        }
        break;
      }
      default: {
        const parsed = parseSessionUpdateEvent(notification);
        for (const event of parsed.events) {
          if (event._tag === "ToolCallUpdated") {
            yield* emitToolCell.value(context, event.toolCall, undefined, event.rawPayload);
          } else if (event._tag === "PlanUpdated") {
            yield* emitPlan(context, event.payload, update.sessionUpdate !== "plan");
          } else if (event._tag === "NoticeReceived") {
            yield* emitNotice(context, event);
          } else if (event._tag === "UnknownUpdate") {
            yield* emitToolCell.value(context, {
              toolCallId: `${context.nativeTurnId}:unsupported:${event.updateType}`,
              kind: "other",
              title: `Unsupported ACP update: ${event.updateType}`,
              status: "completed",
              data: { updateType: event.updateType },
            });
          }
        }
      }
    }
    yield* rearmDeferredFinalize(context);
  });

  // Only the flavor's own start marker counts: agents also send late
  // updates for the previous prompt (Kiro's context usage) and echoes
  // that arrive before they would honor a cancel.
  const markPromptStarted = Effect.fnUntraced(function* (
    notification: EffectAcpSchema.SessionNotification,
  ) {
    const promptStarts = flavor.cancelAfterPromptStarts?.isStart;
    if (promptStarts === undefined) return;
    const context = yield* Ref.get(activeTurn);
    if (context === null || context.nativeThreadId !== notification.sessionId) return;
    if (!(yield* Deferred.isDone(context.promptDispatched))) return;
    if (!promptStarts(notification.update)) return;
    yield* Deferred.succeed(context.promptStarted, undefined);
  });
  const projectAcpRuntimeSessionUpdateEffect =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(
      function* (rawNotification: EffectAcpSchema.SessionNotification) {
        if (flavor.ignoreSessionUpdate?.(rawNotification) === true) return;
        // Replayed history feeds snapshots only; it must not drive live turn or wake state.
        if (sessionUpdateIsReplay(rawNotification)) {
          const normalized =
            flavor.normalizeSessionUpdate?.(rawNotification) ?? rawNotification;
          yield* projectExtractedContextUsage(normalized, false);
          yield* recordLoadedHistory(normalized, false);
          return;
        }
        yield* notePromptProgress(rawNotification);
        const injectedSteerId = flavor.steering?.injectedSteerId?.(rawNotification);
        if (injectedSteerId !== undefined) {
          yield* Deferred.succeed(steerInjection(injectedSteerId), undefined);
        }
        yield* markPromptStarted(rawNotification);
        const embedded = embeddedTerminalIdsFromSessionUpdate(rawNotification);
        if (embedded !== undefined) {
          rememberEmbeddedTerminals({
            ...embedded,
            sessionId: rawNotification.sessionId,
          });
        }
        const notification =
          clientTerminals === undefined
            ? rawNotification
            : resolveEmbeddedTerminalContent(
                rawNotification,
                clientTerminals.readOutputSnapshot,
              );
        if (notification.update.sessionUpdate === "available_commands_update") {
          const sessionId = rawNotification.sessionId;
          const advertisedCommands = notification.update.availableCommands;
          yield* SubscriptionRef.update(advertisedCommandNames, (current) => {
            const updated = new Map(current);
            updated.set(
              sessionId,
              new Set(advertisedCommands.map((command) => command.name.trim().toLowerCase())),
            );
            return updated;
          });
          yield* flavor.onAvailableCommandsUpdate?.(advertisedCommands) ?? Effect.void;
        }
        if (
          notification.update.sessionUpdate === "config_option_update" ||
          notification.update.sessionUpdate === "current_mode_update"
        ) {
          yield* publishSessionConfiguration(runtimeCell.value);
        }
        const normalized = flavor.normalizeSessionUpdate?.(notification) ?? notification;
        // Turn projection misses compactions that finish while idle or after settlement.
        if (
          normalized.update.sessionUpdate === "compaction_update" &&
          normalized.update.status === "completed"
        ) {
          yield* markSessionCompacted(normalized.sessionId, normalized.update.compactionId);
        }
        yield* handleSessionUpdate(normalized);
      },
      Effect.mapError(
        (cause) =>
          new EffectAcpErrors.AcpTransportError({
            detail: "Failed to project an ACP session update",
            cause,
          }),
      ),
    );
  const projectAcpRuntimeSessionUpdate = (
    handlerGeneration: number,
    rawNotification: EffectAcpSchema.SessionNotification,
  ) =>
    runRuntimeCallbackAtGeneration(
      handlerGeneration,
      projectAcpRuntimeSessionUpdateEffect(rawNotification),
    ).pipe(Effect.asVoid);
  return {
    handleSessionUpdate,
    markPromptStarted,
    projectAcpRuntimeSessionUpdateEffect,
    projectAcpRuntimeSessionUpdate,
  };
};

export type AcpSessionUpdates = ReturnType<typeof makeAcpSessionUpdates>;
