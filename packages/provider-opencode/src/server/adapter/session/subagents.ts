import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import type {
  Message as OpenCodeMessage,
  Part as OpenCodePart,
  ToolPart,
} from "@opencode-ai/sdk/v2";
import type {
  ConversationMessage,
  ModelSelection,
  ProviderThread,
  ProviderTurn,
  Subagent,
} from "@mp-lb/simplkode-contracts";
import {
  makeSubagentChildThread,
  subagentThreadTitle,
} from "@mp-lb/simplkode-provider-core/server/subagentProjection";
import { OPENCODE_PROVIDER } from "../constants.ts";
import type {
  ActiveOpenCodeTurn,
  OpenCodeThreadState,
  TerminalTurnStatus,
} from "../sessionState.ts";
import { unwrapData } from "../errors.ts";
import { providerRef } from "../threads.ts";
import { makeOpenCodeTurnTokenUsageAccumulator } from "../tokenUsage.ts";
import { dateTimeFromEpoch, recordString } from "../fields.ts";
import {
  taskSessionId,
  toolCompletedAt,
  toolInput,
  toolModel,
  toolOutput,
  toolStartedAt,
  toolStatus,
  toolTitle,
} from "../tools.ts";
import { openCodeChildPermissionRules, openCodePermissionRules } from "../permissions.ts";
import type { OpenCodeSessionInput } from "../adapterContext.ts";
import type { OpenCodeSessionConnection } from "./connection.ts";
import type { OpenCodeSessionState } from "./state.ts";
import type { OpenCodeSessionEvents } from "./events.ts";

/** Subagents: their child threads and turns. */
export const makeOpenCodeSessionSubagents = (
  ctx: OpenCodeSessionInput
    & OpenCodeSessionConnection
    & OpenCodeSessionState
    & OpenCodeSessionEvents,
) => {
  const {
    busySessionIds,
    client,
    emitProviderEvent,
    emitProviderTurn,
    idAllocator,
    inputProviderSessionId,
    itemOrdinal,
    options,
    relatedSessionOwners,
    sdkCall,
    sessionErrorOutcomes,
    storedUserMessagePosition,
    subagentsByChildSessionId,
    subagentsByNativeItemId,
    threads,
    unstartedSessionIds,
  } = ctx;
  const emitSubagent = Effect.fnUntraced(function* (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
    part: ToolPart,
    childOutcome?: TerminalTurnStatus,
  ) {
    const now = yield* DateTime.now;
    const nativeItemRef = providerRef(part.id);
    const nodeId = idAllocator.derive.nodeFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId: part.id,
    });
    const turnItemId = idAllocator.derive.turnItemFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId: part.id,
    });
    turn.usage.hasSubagents = true;
    const input = toolInput(part);
    const prompt = recordString(input, "prompt") ?? "";
    const title = toolTitle(part) ?? recordString(input, "description") ?? null;
    let context = subagentsByNativeItemId.get(part.id);
    if (context === undefined) {
      context = {
        nativeItemId: part.id,
        nodeId,
        parentState: state,
        parentTurn: turn,
        prompt,
        title,
        startedAt: toolStartedAt(part, now),
        childSessionId: null,
        childThreadId: null,
        childProviderThreadId: null,
        model: null,
        result: null,
        launch: null,
      };
      subagentsByNativeItemId.set(part.id, context);
    }
    context.model = toolModel(part) ?? context.model;
    const childSessionId = taskSessionId(part);
    if (childSessionId !== null && context.childSessionId === null) {
      context.childSessionId = childSessionId;
      context.childThreadId = idAllocator.derive.subagentThread({
        driver: OPENCODE_PROVIDER,
        nativeThreadId: childSessionId,
      });
      context.childProviderThreadId = idAllocator.derive.providerThread({
        driver: OPENCODE_PROVIDER,
        nativeThreadId: childSessionId,
      });
      subagentsByChildSessionId.set(childSessionId, context);
      relatedSessionOwners.set(childSessionId, state);
      const childModelSelection: ModelSelection = {
        instanceId: options.instanceId,
        model: context.model ?? turn.modelSelection.model,
      };
      const childThread = makeSubagentChildThread({
        parentThread: turn.appThread,
        childThreadId: context.childThreadId,
        activeProviderThreadId: context.childProviderThreadId,
        providerInstanceId: options.instanceId,
        modelSelection: childModelSelection,
        title: subagentThreadTitle({
          parentTitle: turn.appThread.title,
          title,
          prompt,
          ordinal: itemOrdinal(turn, part.id),
        }),
        now,
        createdBy: "agent",
        creationSource: "provider",
      });
      const childProviderThread: ProviderThread = {
        id: context.childProviderThreadId,
        driver: OPENCODE_PROVIDER,
        providerInstanceId: options.instanceId,
        providerSessionId: inputProviderSessionId,
        appThreadId: context.childThreadId,
        ownerNodeId: nodeId,
        nativeThreadRef: providerRef(childSessionId),
        nativeConversationHeadRef: null,
        status: "active",
        firstRunOrdinal: null,
        lastRunOrdinal: null,
        handoffIds: [],
        createdAt: now,
        updatedAt: now,
      };
      const childSessionResponse = yield* sdkCall(
        "session.get",
        { sessionID: childSessionId },
        () => client.session.get({ sessionID: childSessionId }),
      );
      const nativeChildSession = unwrapData("session.get", childSessionResponse);
      const childPermission = openCodeChildPermissionRules(
        turn.runtimePolicy,
        nativeChildSession.permission ?? [],
      );
      yield* sdkCall(
        "session.update",
        { sessionID: childSessionId, permission: childPermission },
        () =>
          client.session.update({
            sessionID: childSessionId,
            permission: childPermission,
          }),
      );
      // A Task call with task_id resumes the child, whose earlier turns already hold ordinals.
      const knownChild = threads.get(childSessionId);
      const resumedChild = knownChild?.parentSubagent == null ? undefined : knownChild;
      const nextChildTurnOrdinal =
        resumedChild === undefined
          ? recordString(input, "task_id") === childSessionId
            ? null
            : 1
          : resumedChild.nextChildTurnOrdinal;
      threads.set(childSessionId, {
        nativeSessionId: childSessionId,
        providerThread: childProviderThread,
        appThread: childThread,
        activeTurn: null,
        providerTurns: new Map(),
        runtimeRequests: new Map(),
        messageRoles: resumedChild?.messageRoles ?? new Map(),
        userMessageIds: resumedChild?.userMessageIds ?? [],
        parentSubagent: context,
        nextChildTurnOrdinal,
        nextAdmissionGeneration: 1,
        wake: null,
        lifecyclePermit: Semaphore.makeUnsafe(1),
        permission: childPermission,
        inheritedPermission: openCodePermissionRules(turn.runtimePolicy),
      });
      yield* emitProviderEvent({
        type: "app_thread.created",
        driver: OPENCODE_PROVIDER,
        appThread: childThread,
      });
      yield* emitProviderEvent({
        type: "provider_thread.updated",
        driver: OPENCODE_PROVIDER,
        providerThread: childProviderThread,
      });
    }
    const output = toolOutput(part);
    if (part.state.status === "completed" && output !== undefined) context.result = output;
    const launchStatus = toolStatus(part);
    context.launch =
      childOutcome === undefined &&
      launchStatus.item === "completed" &&
      context.childSessionId !== null &&
      (busySessionIds.has(context.childSessionId) ||
        unstartedSessionIds.has(context.childSessionId))
        ? part
        : null;
    const status =
      context.launch !== null
        ? ({ node: "running", item: "running" } as const)
        : childOutcome === undefined
          ? launchStatus
          : { node: childOutcome, item: childOutcome };
    const completedAt =
      context.launch !== null
        ? null
        : childOutcome === undefined
          ? toolCompletedAt(part, now)
          : now;
    const subagentStatus: Subagent["status"] = status.item;
    const subagent: Subagent = {
      id: nodeId,
      threadId: turn.threadId,
      runId: turn.runId,
      parentNodeId: turn.rootNodeId,
      origin: "provider_native",
      createdBy: "agent",
      driver: OPENCODE_PROVIDER,
      providerInstanceId: options.instanceId,
      providerThreadId: context.childProviderThreadId,
      childThreadId: context.childThreadId,
      nativeTaskRef: nativeItemRef,
      prompt,
      title,
      model: context.model,
      status: subagentStatus,
      result: context.result,
      startedAt: context.startedAt,
      completedAt,
      updatedAt: now,
    };
    yield* emitProviderEvent({
      type: "node.updated",
      driver: OPENCODE_PROVIDER,
      node: {
        id: nodeId,
        threadId: turn.threadId,
        runId: turn.runId,
        parentNodeId: turn.rootNodeId,
        rootNodeId: turn.rootNodeId,
        kind: "subagent",
        status: status.node,
        countsForRun: false,
        providerThreadId: context.childProviderThreadId ?? state.providerThread.id,
        providerTurnId: turn.providerTurnId,
        nativeItemRef,
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt: context.startedAt,
        completedAt,
      },
    });
    yield* emitProviderEvent({
      type: "subagent.updated",
      driver: OPENCODE_PROVIDER,
      subagent,
    });
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: OPENCODE_PROVIDER,
      turnItem: {
        id: turnItemId,
        threadId: turn.threadId,
        runId: turn.runId,
        nodeId,
        providerThreadId: state.providerThread.id,
        providerTurnId: turn.providerTurnId,
        nativeItemRef,
        parentItemId: null,
        ordinal: itemOrdinal(turn, part.id),
        status: status.item,
        title,
        startedAt: context.startedAt,
        completedAt,
        updatedAt: now,
        type: "subagent",
        subagentId: nodeId,
        origin: "provider_native",
        driver: OPENCODE_PROVIDER,
        providerInstanceId: options.instanceId,
        childThreadId: context.childThreadId,
        prompt,
        result: context.result,
      },
    });
  });

  const settleLaunchedSubagents = Effect.fnUntraced(function* (
    childSessionId: string,
    outcome?: TerminalTurnStatus,
  ) {
    const lastTurn = Array.from(threads.get(childSessionId)?.providerTurns.values() ?? []).at(
      -1,
    )?.status;
    const errorOutcome = sessionErrorOutcomes.get(childSessionId);
    sessionErrorOutcomes.delete(childSessionId);
    const childOutcome =
      outcome ??
      errorOutcome ??
      (lastTurn === "interrupted" || lastTurn === "failed" || lastTurn === "cancelled"
        ? lastTurn
        : "completed");
    for (const context of subagentsByNativeItemId.values()) {
      if (context.childSessionId === childSessionId && context.launch !== null) {
        yield* emitSubagent(
          context.parentState,
          context.parentTurn,
          context.launch,
          childOutcome,
        );
      }
    }
  });

  // No idle event settles a launched child that Stop aborts before it reports busy.
  const interruptLaunchedSubagents = Effect.fnUntraced(function* (rootSessionId: string) {
    for (const context of subagentsByNativeItemId.values()) {
      let owner = context.parentState;
      while (owner.parentSubagent !== null) owner = owner.parentSubagent.parentState;
      if (owner.nativeSessionId === rootSessionId && context.launch !== null) {
        yield* emitSubagent(
          context.parentState,
          context.parentTurn,
          context.launch,
          "interrupted",
        );
      }
    }
  });

  const createChildTurn = Effect.fnUntraced(function* (
    state: OpenCodeThreadState,
    message: Extract<OpenCodeMessage, { role: "user" }>,
  ) {
    if (state.appThread === null || state.parentSubagent === null) return null;
    const ordinal =
      state.nextChildTurnOrdinal ??
      (yield* storedUserMessagePosition(state.nativeSessionId, message.id));
    state.nextChildTurnOrdinal = ordinal + 1;
    const now = yield* DateTime.now;
    const startedAt = dateTimeFromEpoch(message.time.created, now);
    const rootNodeId = idAllocator.derive.nodeFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId: `${state.nativeSessionId}:root:${message.id}`,
    });
    const providerTurnId = idAllocator.derive.providerTurn({
      driver: OPENCODE_PROVIDER,
      nativeTurnId: message.id,
    });
    const providerTurn: ProviderTurn = {
      id: providerTurnId,
      providerThreadId: state.providerThread.id,
      nodeId: rootNodeId,
      runAttemptId: null,
      nativeTurnRef: providerRef(message.id, "weak"),
      ordinal,
      status: "running",
      startedAt,
      completedAt: null,
    };
    const turn: ActiveOpenCodeTurn = {
      isRoot: false,
      threadId: state.appThread.id,
      runId: null,
      rootNodeId,
      appThread: state.appThread,
      modelSelection: state.appThread.modelSelection,
      runtimePolicy: state.parentSubagent.parentTurn.runtimePolicy,
      providerTurnId,
      providerThreadId: providerTurn.providerThreadId,
      runOrdinal: state.parentSubagent.parentTurn.runOrdinal,
      startedAt,
      itemOrdinals: new Map(),
      usage: makeOpenCodeTurnTokenUsageAccumulator(),
      parts: new Map(),
      partIdsByMessage: new Map(),
      toolNamesByCallId: new Map(),
      providerTurn,
      nextItemOrdinal: 1,
      nativeUserMessageId: message.id,
      unsentRootPromptId: null,
      admissionMessageId: null,
      priorWakePromptIds: new Set(),
      priorWakeSettled: null,
      interrupted: false,
      finalized: false,
      contextOverflow: null,
      planId: null,
      admissionGeneration: 0,
      admissionReconciliationGeneration: null,
      admissionPending: false,
      admissionAccepted: true,
      admissionMessageObserved: true,
      idleDuringAdmission: false,
      admissionUncertain: false,
      admissionStatusSequence: 0,
      admissionSettled: Deferred.makeUnsafe<void>(),
      admissionAbortController: null,
    };
    state.activeTurn = turn;
    state.providerTurns.set(String(providerTurnId), providerTurn);
    yield* emitProviderEvent({
      type: "node.updated",
      driver: OPENCODE_PROVIDER,
      node: {
        id: rootNodeId,
        threadId: turn.threadId,
        runId: null,
        parentNodeId: null,
        rootNodeId,
        kind: "root_turn",
        status: "running",
        countsForRun: false,
        providerThreadId: state.providerThread.id,
        providerTurnId,
        nativeItemRef: providerRef(message.id, "weak"),
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt,
        completedAt: null,
      },
    });
    yield* emitProviderTurn(state, turn, "running", null);
    return turn;
  });

  const projectChildUserPart = Effect.fnUntraced(function* (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
    part: Extract<OpenCodePart, { type: "text" }>,
  ) {
    const now = yield* DateTime.now;
    const messageId = idAllocator.derive.messageFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId: part.messageID,
    });
    const turnItemId = idAllocator.derive.turnItemFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId: part.messageID,
    });
    const projected: ConversationMessage = {
      createdBy: "agent",
      creationSource: "provider",
      id: messageId,
      threadId: turn.threadId,
      runId: null,
      nodeId: turn.rootNodeId,
      role: "user",
      text: part.text,
      attachments: [],
      streaming: false,
      createdAt: turn.startedAt,
      updatedAt: now,
    };
    yield* emitProviderEvent({
      type: "message.updated",
      driver: OPENCODE_PROVIDER,
      message: projected,
    });
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: OPENCODE_PROVIDER,
      turnItem: {
        createdBy: "agent",
        creationSource: "provider",
        id: turnItemId,
        threadId: turn.threadId,
        runId: null,
        nodeId: turn.rootNodeId,
        providerThreadId: state.providerThread.id,
        providerTurnId: turn.providerTurnId,
        nativeItemRef: providerRef(part.messageID),
        parentItemId: null,
        ordinal: itemOrdinal(turn, part.messageID),
        status: "completed",
        title: null,
        startedAt: projected.createdAt,
        completedAt: now,
        updatedAt: now,
        type: "user_message",
        messageId,
        inputIntent: "turn_start",
        text: part.text,
        attachments: [],
      },
    });
  });
  return {
    emitSubagent,
    settleLaunchedSubagents,
    interruptLaunchedSubagents,
    createChildTurn,
    projectChildUserPart,
  };
};

export type OpenCodeSessionSubagents = ReturnType<typeof makeOpenCodeSessionSubagents>;
