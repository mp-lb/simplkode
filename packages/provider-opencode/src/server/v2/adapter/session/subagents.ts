import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { isWorkActive, type ProviderThread, type ProviderTurn } from "@mp-lb/simplcode-contracts";
import {
  makeSubagentChildThread,
  makeSubagentConversationArtifacts,
  subagentThreadTitle,
} from "@mp-lb/simplcode-provider-core/server/subagentProjection";
import type { SubagentCall, ThreadState } from "../sessionState.ts";
import { ref } from "../fields.ts";
import { REQUEST_REPLY_TIMEOUT } from "../approvals.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionModels } from "./models.ts";
import type { OpenCode2SessionTurnItems } from "./turnItems.ts";
import type { OpenCode2SessionTurns } from "./turns.ts";
import type { OpenCode2SessionPermissions } from "./permissions.ts";

/** Subagents: their child threads and turns. */
export const makeOpenCode2SessionSubagents = (
  ctx: OpenCode2SessionInput
    & OpenCode2SessionState
    & OpenCode2SessionThreads
    & OpenCode2SessionModels
    & OpenCode2SessionTurnItems
    & OpenCode2SessionTurns
    & OpenCode2SessionPermissions,
) => {
  const {
    announced,
    callsAttachedTo,
    childOwners,
    driver,
    emit,
    emitProviderThread,
    emitProviderTurn,
    idAllocator,
    input,
    instanceId,
    makeTurn,
    newThreadState,
    ordinalOf,
    rootOf,
    syncRosterAncestors,
    threads,
    withReportedModel,
    writeRules,
  } = ctx;
  const emitSubagent = Effect.fnUntraced(function* (call: SubagentCall) {
    const updatedAt = yield* DateTime.now;
    const { turn, state } = call;
    const nodeId = idAllocator.derive.nodeFromProviderItem({
      driver,
      nativeItemId: call.nativeId,
    });
    const completedAt = isWorkActive(call.status)
      ? null
      : (call.completedAt ?? updatedAt);
    const childProviderThreadId = call.child?.providerThread.id ?? null;
    const childThreadId = call.child?.subagent?.appThread.id ?? null;
    yield* emit({
      type: "node.updated",
      driver,
      node: {
        id: nodeId,
        threadId: turn.input.threadId,
        runId: turn.input.runId,
        parentNodeId: turn.input.rootNodeId,
        rootNodeId: turn.input.rootNodeId,
        kind: "subagent",
        status: call.status,
        countsForRun: false,
        providerThreadId: childProviderThreadId ?? state.providerThread.id,
        providerTurnId: turn.providerTurn.id,
        nativeItemRef: ref(call.nativeId),
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt: call.startedAt,
        completedAt,
      },
    });
    yield* emit({
      type: "subagent.updated",
      driver,
      subagent: {
        id: nodeId,
        threadId: turn.input.threadId,
        runId: turn.input.runId,
        parentNodeId: turn.input.rootNodeId,
        origin: "provider_native",
        createdBy: "agent",
        driver,
        providerInstanceId: instanceId,
        providerThreadId: childProviderThreadId,
        childThreadId,
        nativeTaskRef: ref(call.nativeId),
        prompt: call.prompt,
        title: call.title,
        model: call.model,
        status: call.status,
        result: call.result,
        startedAt: call.startedAt,
        completedAt,
        updatedAt,
      },
    });
    yield* emit({
      type: "turn_item.updated",
      driver,
      turnItem: {
        id: idAllocator.derive.turnItemFromProviderItem({ driver, nativeItemId: call.nativeId }),
        threadId: turn.input.threadId,
        runId: turn.input.runId,
        nodeId,
        providerThreadId: state.providerThread.id,
        providerTurnId: turn.providerTurn.id,
        nativeItemRef: ref(call.nativeId),
        parentItemId: null,
        ordinal: call.ordinal,
        status: call.status,
        title: call.title,
        startedAt: call.startedAt,
        completedAt,
        updatedAt,
        type: "subagent",
        subagentId: nodeId,
        origin: "provider_native",
        driver,
        providerInstanceId: instanceId,
        childThreadId,
        prompt: call.prompt,
        result: call.result,
      },
    });
    yield* syncRosterAncestors(call.state);
  });

  const attachChild = Effect.fnUntraced(function* (call: SubagentCall, childId: string) {
    if (call.child !== undefined) return;
    const info = announced.get(childId);
    announced.delete(childId);
    const now = yield* DateTime.now;
    const nodeId = idAllocator.derive.nodeFromProviderItem({
      driver,
      nativeItemId: call.nativeId,
    });
    const childThreadId = idAllocator.derive.subagentThread({
      driver,
      nativeThreadId: childId,
      providerInstanceId: instanceId,
    });
    const providerThreadId = idAllocator.derive.providerThread({
      driver,
      nativeThreadId: childId,
      providerInstanceId: instanceId,
    });
    if (info?.model !== undefined) call.model = `${info.model.providerID}/${info.model.id}`;
    call.title = call.title ?? info?.title ?? null;
    const parentThread = call.turn.input.appThread;
    const appThread = makeSubagentChildThread({
      parentThread,
      childThreadId,
      activeProviderThreadId: providerThreadId,
      providerInstanceId: instanceId,
      modelSelection: {
        instanceId,
        model: call.model ?? call.turn.input.modelSelection.model,
      },
      title: subagentThreadTitle({
        parentTitle: parentThread.title,
        title: call.title,
        prompt: call.prompt,
        ordinal: call.ordinal,
      }),
      now,
      createdBy: "agent",
      creationSource: "provider",
    });
    const providerThread: ProviderThread = {
      id: providerThreadId,
      driver,
      providerInstanceId: instanceId,
      providerSessionId: input.providerSessionId,
      appThreadId: childThreadId,
      ownerNodeId: nodeId,
      nativeThreadRef: ref(childId),
      nativeConversationHeadRef: null,
      status: "active",
      firstRunOrdinal: null,
      lastRunOrdinal: null,
      handoffIds: [],
      createdAt: now,
      updatedAt: now,
    };
    const previous = threads.get(childId);
    // A call to a running child steers that run; OpenCode reports it once for all its calls.
    if (previous?.active !== undefined) call.run = previous.subagent?.turns;
    const subagent = {
      call,
      appThread,
      turns: previous?.subagent?.turns ?? 0,
      prompt: call.prompt,
      queued: undefined,
    };
    const child =
      previous ?? newThreadState(childId, providerThread, call.state.directory, subagent);
    child.subagent = subagent;
    child.sessionScopedBackground = false;
    child.model = info?.model ?? child.model;
    child.providerThread = withReportedModel(providerThread, child.model);
    child.directory = call.state.directory;
    child.agent = info?.agent ?? call.agent ?? child.agent;
    child.rules = info?.permissions ?? child.rules;
    threads.set(childId, child);
    childOwners.set(childId, rootOf(call.state));
    call.child = child;
    yield* emit({ type: "app_thread.created", driver, appThread });
    yield* emitProviderThread(child);
    yield* emitSubagent(call);
    // Reused child sessions may retain old mode rules; refresh policy as soon as the call identifies them.
    if (info === undefined) {
      yield* writeRules(child, rootOf(call.state).policy).pipe(
        Effect.timeout(REQUEST_REPLY_TIMEOUT),
        Effect.ignore({ log: true }),
      );
    }
  });

  const startChildTurn = Effect.fnUntraced(function* (child: ThreadState) {
    const subagent = child.subagent;
    if (subagent === undefined || child.active !== undefined) return;
    subagent.turns += 1;
    for (const call of callsAttachedTo(child)) call.run ??= subagent.turns;
    const startedAt = yield* DateTime.now;
    const nativeTurnId = `${child.sessionId}:turn:${subagent.turns}`;
    const rootNodeId = idAllocator.derive.nodeFromProviderItem({
      driver,
      nativeItemId: `${nativeTurnId}:root`,
    });
    const providerTurn: ProviderTurn = {
      id: idAllocator.derive.providerTurn({ driver, nativeTurnId }),
      providerThreadId: child.providerThread.id,
      nodeId: rootNodeId,
      runAttemptId: null,
      nativeTurnRef: ref(nativeTurnId, "weak"),
      ordinal: subagent.turns,
      status: "running",
      startedAt,
      completedAt: null,
    };
    const turn = makeTurn(
      {
        appThread: subagent.appThread,
        threadId: subagent.appThread.id,
        runId: null,
        runOrdinal: subagent.call.turn.input.runOrdinal,
        rootNodeId,
        modelSelection: subagent.appThread.modelSelection,
        runtimePolicy: subagent.call.turn.input.runtimePolicy,
      },
      providerTurn,
      { scope: `${child.sessionId}:`, awaitingStart: false },
    );
    turn.before = subagent.queued;
    subagent.queued = undefined;
    child.active = turn;
    child.sessionScopedBackground = false;
    yield* emit({
      type: "node.updated",
      driver,
      node: {
        id: rootNodeId,
        threadId: turn.input.threadId,
        runId: null,
        parentNodeId: null,
        rootNodeId,
        kind: "root_turn",
        status: "running",
        countsForRun: false,
        providerThreadId: child.providerThread.id,
        providerTurnId: providerTurn.id,
        nativeItemRef: ref(nativeTurnId, "weak"),
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt,
        completedAt: null,
      },
    });
    yield* emitProviderTurn(turn, providerTurn);
    const prompt = subagent.prompt;
    subagent.prompt = undefined;
    if (prompt !== undefined && prompt.length > 0) {
      const nativeId = `${nativeTurnId}:prompt`;
      const artifacts = makeSubagentConversationArtifacts({
        messageId: idAllocator.derive.messageFromProviderItem({ driver, nativeItemId: nativeId }),
        senderThreadId: subagent.call.turn.input.threadId,
        turnItemId: idAllocator.derive.turnItemFromProviderItem({
          driver,
          nativeItemId: nativeId,
        }),
        threadId: turn.input.threadId,
        rootNodeId,
        providerThreadId: child.providerThread.id,
        providerTurnId: providerTurn.id,
        nativeItemRef: ref(nativeId, "weak"),
        role: "user",
        text: prompt,
        ordinal: ordinalOf(turn, nativeId),
        now: startedAt,
      });
      yield* emit({ type: "message.updated", driver, message: artifacts.message });
      yield* emit({ type: "turn_item.updated", driver, turnItem: artifacts.turnItem });
    }
  });
  return { emitSubagent, attachChild, startChildTurn };
};

export type OpenCode2SessionSubagents = ReturnType<typeof makeOpenCode2SessionSubagents>;
