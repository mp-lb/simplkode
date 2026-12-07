import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Semaphore from "effect/Semaphore";
import type { Subagent } from "@mp-lb/simplkode-contracts";
import {
  makeSubagentChildThread,
  makeSubagentConversationArtifacts,
  subagentThreadTitle,
} from "@mp-lb/simplkode-provider-core/server/subagentProjection";
import { makeProviderThread } from "../threads.ts";
import type { ActiveAcpTurn } from "../sessionState.ts";
import { acpSubagentStatusIsTerminal, type ActiveAcpSubagent } from "../subagents.ts";
import type { AcpAdapterSubagentUpdate } from "../flavor.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionEvents } from "./events.ts";
import type { AcpSessionSubagentTranscripts } from "./subagentTranscripts.ts";

/** Subagents the agent reports: their child threads, nodes and outcomes. */
export const makeAcpSessionSubagents = (
  ctx: AcpSessionInput
    & AcpSessionIds
    & AcpSessionState
    & AcpSessionEvents
    & AcpSessionSubagentTranscripts,
) => {
  const {
    drainSubagentTranscript,
    driver,
    emitProviderEvent,
    emitSubagentAssistant,
    flavor,
    flushSubagentAssistant,
    idAllocator,
    input,
    itemIdentityVersionCell,
    projectSubagentNotification,
    providerMessageId,
    providerNodeId,
    providerThreadByNativeSessionId,
    providerTurnItemId,
    resolveItemOrdinal,
    startSubagentTrailingTranscriptDrain,
    startSubagentTranscriptFollower,
    stopSubagentTranscriptFollower,
  } = ctx;
  const emitSubagent = Effect.fnUntraced(function* (
    context: ActiveAcpTurn,
    reported: AcpAdapterSubagentUpdate,
  ) {
    // Providers with cancellation detection already classify their subagent failures.
    const update: AcpAdapterSubagentUpdate =
      flavor.isCancelledToolCall === undefined &&
      context.interrupted &&
      reported.status === "failed"
        ? { ...reported, status: "interrupted" }
        : reported;
    // Hydration uses a new toolCallId but references the original child by subagent_id or task id.
    const existing =
      context.subagents.get(update.nativeTaskId) ??
      (update.childSessionId !== null
        ? context.subagentsBySessionId.get(update.childSessionId)
        : undefined);
    const updateIsTerminal = acpSubagentStatusIsTerminal(update.status);
    if (
      existing !== undefined &&
      acpSubagentStatusIsTerminal(existing.task.status) &&
      !updateIsTerminal
    ) {
      return;
    }
    if (
      existing !== undefined &&
      existing.task.status === update.status &&
      updateIsTerminal &&
      existing.terminalStatusProjected
    ) {
      return;
    }
    // Empty-prompt hydration must match existing lineage; only spawn ACKs can create it.
    if (existing === undefined) {
      const isHydrationOnly = update.prompt === "" && update.title === null;
      if (isHydrationOnly || update.suppressNormalTool === false) {
        return;
      }
    }
    const now = yield* DateTime.now;
    const nativeTaskId = existing?.task.nativeTaskRef?.nativeId ?? update.nativeTaskId;
    const nativeItemRef = {
      driver,
      nativeId: nativeTaskId,
      strength: "strong" as const,
    };
    const nodeId = existing?.task.id ?? providerNodeId(nativeTaskId);
    const childThreadId =
      existing?.childThreadId ??
      idAllocator.derive.subagentThread({
        driver,
        providerInstanceId: context.input.modelSelection.instanceId,
        nativeThreadId: `${context.nativeThreadId}:task:${nativeTaskId}`,
      });
    const childRootNodeId =
      existing?.childRootNodeId ?? providerNodeId(`${nativeTaskId}:child-root`);
    const turnItemId = existing?.turnItemId ?? providerTurnItemId(nativeTaskId);
    const turnItemOrdinal =
      existing?.turnItemOrdinal ?? (yield* resolveItemOrdinal(context, nativeTaskId));
    const taskStatus = update.status;
    const task: Subagent = {
      ...(existing?.task ?? {
        id: nodeId,
        threadId: context.input.threadId,
        runId: context.input.runId,
        parentNodeId: context.input.rootNodeId,
        origin: "provider_native" as const,
        createdBy: "agent" as const,
        driver,
        providerInstanceId: context.input.modelSelection.instanceId,
        providerThreadId: null,
        childThreadId,
        nativeTaskRef: nativeItemRef,
        prompt: update.prompt,
        title: update.title,
        result: null,
        startedAt: now,
      }),
      model: update.model?.trim() || existing?.task.model || null,
      status: taskStatus,
      result: update.result ?? existing?.task.result ?? null,
      completedAt: acpSubagentStatusIsTerminal(taskStatus) ? now : null,
      updatedAt: now,
    };
    const subagent: ActiveAcpSubagent = existing ?? {
      task,
      rootSessionId: context.nativeThreadId,
      childThreadId,
      childRootNodeId,
      turnItemId,
      turnItemOrdinal,
      providerTurnId: context.providerTurnId,
      parentProviderThreadId: context.input.providerThread.id,
      childSessionId: null,
      assistantText: "",
      assistantMessages: new Map(),
      pendingAssistantMessages: new Set(),
      childItemOrdinals: new Map(),
      nextChildOrdinal: 101,
      terminalStatusProjected: false,
      toolState: {
        tools: new Map(),
        toolUpdatesSkipped: new Map(),
        toolStartedAt: new Map(),
      },
      interruptedToolIds: new Set(),
      toolSessionIds: new Map(),
      transcriptEntryFingerprints: new Map(),
      transcriptStartedAt: new Map(),
      transcriptOpenEntries: new Map(),
      lastTranscriptEntryKinds: new Map(),
      transcriptDrainPermit: yield* Semaphore.make(1),
      transcriptFollowerStop: undefined,
      transcriptFollowerStarted: false,
      transcriptTrailingDrainStop: undefined,
      transcriptTrailingDrainStarted: false,
    };
    subagent.task = task;
    context.subagents.set(nativeTaskId, subagent);

    if (existing === undefined) {
      yield* emitProviderEvent({
        type: "app_thread.created",
        driver,
        appThread: makeSubagentChildThread({
          parentThread: context.input.appThread,
          childThreadId,
          activeProviderThreadId: null,
          providerInstanceId: context.input.modelSelection.instanceId,
          modelSelection: {
            ...context.input.modelSelection,
            model: task.model ?? context.input.modelSelection.model,
          },
          title: subagentThreadTitle({
            parentTitle: context.input.appThread.title,
            title: update.title,
            prompt: update.prompt,
            ordinal: context.subagents.size,
          }),
          now,
          createdBy: "agent",
          creationSource: "provider",
        }),
      });
      const promptNativeItemId = `${nativeTaskId}:prompt`;
      const promptArtifacts = makeSubagentConversationArtifacts({
        senderThreadId: context.input.threadId,
        messageId: providerMessageId(promptNativeItemId),
        turnItemId: providerTurnItemId(promptNativeItemId),
        threadId: childThreadId,
        rootNodeId: childRootNodeId,
        providerThreadId: null,
        providerTurnId: null,
        nativeItemRef: { driver, nativeId: promptNativeItemId, strength: "weak" },
        role: "user",
        text: update.prompt,
        ordinal: 100,
        now,
      });
      yield* emitProviderEvent({
        type: "message.updated",
        driver,
        message: promptArtifacts.message,
      });
      yield* emitProviderEvent({
        type: "turn_item.updated",
        driver,
        turnItem: promptArtifacts.turnItem,
      });
    }

    const childSessionId = update.childSessionId;
    if (childSessionId !== null && subagent.childSessionId === null) {
      subagent.childSessionId = childSessionId;
      context.subagentsBySessionId.set(childSessionId, subagent);
      const providerThread = makeProviderThread({
        driver,
        providerInstanceId: context.input.modelSelection.instanceId,
        idAllocator,
        appThreadId: childThreadId,
        providerSessionId: input.providerSessionId,
        nativeThreadId: childSessionId,
        ...(itemIdentityVersionCell.value === undefined ? {} : { itemIdentityVersion: itemIdentityVersionCell.value }),
        now,
      });
      subagent.task = { ...subagent.task, providerThreadId: providerThread.id };
      yield* Ref.update(providerThreadByNativeSessionId, (current) =>
        new Map(current).set(childSessionId, providerThread),
      );
      yield* emitProviderEvent({
        type: "provider_thread.updated",
        driver,
        providerThread: { ...providerThread, status: "idle" },
      });
      const buffered = context.pendingSubagentNotifications.get(childSessionId) ?? [];
      context.pendingSubagentNotifications.delete(childSessionId);
      yield* Effect.forEach(
        buffered,
        (notification) => projectSubagentNotification(subagent, notification, context),
        { concurrency: 1, discard: true },
      );
    }

    if (acpSubagentStatusIsTerminal(taskStatus)) {
      yield* stopSubagentTranscriptFollower(subagent);
      yield* drainSubagentTranscript(subagent, true);
      yield* startSubagentTrailingTranscriptDrain(subagent, taskStatus);
    }

    yield* flushSubagentAssistant(subagent);
    // A failed child's result explains the failure; it is not the child's reply.
    if (
      taskStatus !== "running" &&
      reported.status !== "failed" &&
      subagent.assistantText.length === 0 &&
      update.result !== null
    ) {
      yield* emitSubagentAssistant(subagent, update.result);
    }
    const result = update.result ?? subagent.task.result ?? (subagent.assistantText || null);
    subagent.task = {
      ...subagent.task,
      status: taskStatus,
      result,
      completedAt: acpSubagentStatusIsTerminal(taskStatus) ? now : null,
      updatedAt: now,
    };
    const providerThreadId = subagent.task.providerThreadId;
    yield* emitProviderEvent({
      type: "node.updated",
      driver,
      node: {
        id: nodeId,
        threadId: context.input.threadId,
        runId: subagent.task.runId,
        parentNodeId: subagent.task.parentNodeId,
        rootNodeId: subagent.task.parentNodeId,
        kind: "subagent",
        status: taskStatus,
        countsForRun: false,
        providerThreadId: context.input.providerThread.id,
        providerTurnId: subagent.providerTurnId,
        nativeItemRef,
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt: subagent.task.startedAt,
        completedAt: subagent.task.completedAt,
      },
    });
    yield* emitProviderEvent({
      type: "node.updated",
      driver,
      node: {
        id: childRootNodeId,
        threadId: childThreadId,
        runId: null,
        parentNodeId: null,
        rootNodeId: childRootNodeId,
        kind: "root_turn",
        status: taskStatus,
        countsForRun: false,
        providerThreadId,
        providerTurnId: null,
        nativeItemRef,
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt: subagent.task.startedAt,
        completedAt: subagent.task.completedAt,
      },
    });
    yield* emitProviderEvent({ type: "subagent.updated", driver, subagent: subagent.task });
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver,
      turnItem: {
        id: turnItemId,
        threadId: context.input.threadId,
        runId: subagent.task.runId,
        nodeId,
        providerThreadId: context.input.providerThread.id,
        providerTurnId: subagent.providerTurnId,
        nativeItemRef,
        parentItemId: null,
        ordinal: turnItemOrdinal,
        status: taskStatus,
        title: subagent.task.title,
        startedAt: subagent.task.startedAt,
        completedAt: subagent.task.completedAt,
        updatedAt: now,
        type: "subagent",
        subagentId: subagent.task.id,
        origin: "provider_native",
        driver,
        providerInstanceId: context.input.modelSelection.instanceId,
        childThreadId,
        prompt: subagent.task.prompt,
        result,
      },
    });
    if (acpSubagentStatusIsTerminal(taskStatus)) {
      subagent.terminalStatusProjected = true;
    } else {
      yield* startSubagentTranscriptFollower(subagent);
    }
  });
  return { emitSubagent };
};

export type AcpSessionSubagents = ReturnType<typeof makeAcpSessionSubagents>;
