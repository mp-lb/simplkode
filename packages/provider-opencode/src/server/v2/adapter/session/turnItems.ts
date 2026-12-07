import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type {
  ConversationMessage,
  ExecutionNode,
  PlanStep,
  ProviderFailure,
  TurnItem,
} from "@mp-lb/simplkode-contracts";
import { readableProviderErrorMessage } from "../../../providerErrorMessage.ts";
import {
  backgroundWorkNotification,
  type BackgroundWorkReport,
} from "@mp-lb/simplkode-provider-core/server/notification";
import {
  makeProviderFailure,
  makeProviderRetryTurnItem,
} from "@mp-lb/simplkode-provider-core/server/failure";
import type { ActiveTurn, EventOf, ThreadState, TurnTerminal } from "../sessionState.ts";
import { ref } from "../fields.ts";
import type { NativeTodoList } from "../schemas.ts";
import { isUsageLimit } from "../errors.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";

/**
 * Turn items: nodes, text, delivered reports, external prompts, to-do lists, compactions and
 * retries.
 */
export const makeOpenCode2SessionTurnItems = (
  ctx: OpenCode2SessionInput & OpenCode2SessionThreads,
) => {
  const { driver, emit, emitProviderThread, idAllocator } = ctx;
  const ordinalOf = (turn: ActiveTurn, nativeId: string) => {
    const known = turn.ordinals.get(nativeId);
    if (known !== undefined) return known;
    const next = turn.nextOrdinal++;
    turn.ordinals.set(nativeId, next);
    return next;
  };

  const itemBase = (
    state: ThreadState,
    turn: ActiveTurn,
    nativeId: string,
    status: TurnItem["status"],
    startedAt: DateTime.Utc,
    completedAt: DateTime.Utc | null,
    updatedAt: DateTime.Utc,
  ) => ({
    id: idAllocator.derive.turnItemFromProviderItem({ driver, nativeItemId: nativeId }),
    threadId: turn.input.threadId,
    runId: turn.input.runId,
    nodeId: idAllocator.derive.nodeFromProviderItem({ driver, nativeItemId: nativeId }),
    providerThreadId: state.providerThread.id,
    providerTurnId: turn.providerTurn.id,
    nativeItemRef: ref(nativeId),
    parentItemId: null,
    ordinal: ordinalOf(turn, nativeId),
    status,
    title: null,
    startedAt,
    completedAt,
    updatedAt,
  });

  const emitNode = (
    state: ThreadState,
    turn: ActiveTurn,
    nativeId: string,
    kind: ExecutionNode["kind"],
    status: ExecutionNode["status"],
    startedAt: DateTime.Utc,
    completedAt: DateTime.Utc | null,
  ) =>
    emit({
      type: "node.updated",
      driver,
      node: {
        id: idAllocator.derive.nodeFromProviderItem({ driver, nativeItemId: nativeId }),
        threadId: turn.input.threadId,
        runId: turn.input.runId,
        parentNodeId: turn.input.rootNodeId,
        rootNodeId: turn.input.rootNodeId,
        kind,
        status,
        countsForRun: false,
        providerThreadId: state.providerThread.id,
        providerTurnId: turn.providerTurn.id,
        nativeItemRef: ref(nativeId),
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt,
        completedAt,
      },
    });

  const emitText = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    data: {
      readonly assistantMessageID: string;
      readonly ordinal: number;
      readonly text?: string;
    },
    kind: "text" | "reasoning",
    update: (current: string) => string,
    completed = "text" in data,
    phase?: "final_answer",
  ) {
    const nativeId = `${data.assistantMessageID}:${kind}:${data.ordinal}`;
    const updatedAt = yield* DateTime.now;
    const entry = turn.texts.get(nativeId) ?? {
      block: data,
      kind,
      startedAt: updatedAt,
      text: "",
    };
    entry.text = update(entry.text);
    if (completed) turn.texts.delete(nativeId);
    else turn.texts.set(nativeId, entry);
    if (entry.text.length === 0) return;
    if (completed && kind === "text") {
      turn.answer = entry.text;
      turn.closingText = entry;
    }
    const status = completed ? "completed" : "running";
    const completedAt = completed ? updatedAt : null;
    const nodeKind = kind === "text" ? "assistant_message" : "reasoning";
    yield* emitNode(state, turn, nativeId, nodeKind, status, entry.startedAt, completedAt);
    const base = itemBase(state, turn, nativeId, status, entry.startedAt, completedAt, updatedAt);
    if (kind === "reasoning") {
      yield* emit({
        type: "turn_item.updated",
        driver,
        turnItem: { ...base, type: "reasoning", text: entry.text, streaming: !completed },
      });
      return;
    }
    const messageId = idAllocator.derive.messageFromProviderItem({
      driver,
      nativeItemId: nativeId,
    });
    const message: ConversationMessage = {
      createdBy: "agent",
      creationSource: "provider",
      id: messageId,
      threadId: turn.input.threadId,
      runId: turn.input.runId,
      nodeId: base.nodeId,
      role: "assistant",
      text: entry.text,
      attachments: [],
      streaming: !completed,
      createdAt: entry.startedAt,
      updatedAt,
    };
    yield* emit({ type: "message.updated", driver, message });
    yield* emit({
      type: "turn_item.updated",
      driver,
      turnItem: {
        ...base,
        type: "assistant_message",
        messageId,
        text: entry.text,
        streaming: !completed,
        ...(phase === undefined ? {} : { phase }),
      },
    });
  });

  // Background reports delivered into a running turn never reach a wake, so show them here.
  const emitDeliveredReport = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    inboxId: string,
    report: BackgroundWorkReport,
  ) {
    // A report can land right after the answer; the reply to it must not fold the answer away.
    const answer = turn.closingText;
    if (answer !== undefined) {
      const nativeId = `${answer.block.assistantMessageID}:text:${answer.block.ordinal}`;
      turn.texts.set(nativeId, answer);
      yield* emitText(state, turn, answer.block, "text", (text) => text, true, "final_answer");
      turn.closingText = undefined;
    }
    const now = yield* DateTime.now;
    yield* emit({
      type: "turn_item.updated",
      driver,
      turnItem: {
        ...itemBase(state, turn, inboxId, "completed", now, now, now),
        nodeId: turn.input.rootNodeId,
        type: "notification",
        ...backgroundWorkNotification([report]),
      },
    });
  });

  // simplkode's own prompts are sent while their turn is active, so only other clients reach here.
  const emitExternalPrompt = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    inboxId: string,
    text: string,
  ) {
    const now = yield* DateTime.now;
    const base = {
      ...itemBase(state, turn, inboxId, "completed", now, now, now),
      nodeId: turn.input.rootNodeId,
    };
    // History derives the same ID from the message ID, so a later snapshot does not duplicate it.
    const messageId = idAllocator.derive.messageFromProviderItem({
      driver,
      nativeItemId: inboxId,
    });
    yield* emit({
      type: "message.updated",
      driver,
      message: {
        createdBy: "user",
        creationSource: "provider",
        id: messageId,
        threadId: turn.input.threadId,
        runId: turn.input.runId,
        nodeId: base.nodeId,
        role: "user",
        text,
        attachments: [],
        streaming: false,
        createdAt: now,
        updatedAt: now,
      },
    });
    yield* emit({
      type: "turn_item.updated",
      driver,
      turnItem: {
        ...base,
        createdBy: "user",
        creationSource: "provider",
        type: "user_message",
        messageId,
        inputIntent: "turn_start",
        text,
        attachments: [],
      },
    });
  });

  // Todo updates share the provider event span.
  const emitTodo = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    todos: typeof NativeTodoList.Type.todos,
  ) {
    turn.todoPlanId ??= yield* idAllocator.allocate.plan({
      threadId: turn.input.threadId,
      ...(turn.input.runId === null ? {} : { runId: turn.input.runId }),
      driver,
    });
    const nativeId = `${state.sessionId}:todo:${turn.providerTurn.id}`;
    const now = yield* DateTime.now;
    const startedAt = turn.startedAt.get(nativeId) ?? now;
    turn.startedAt.set(nativeId, startedAt);
    const steps: Array<PlanStep> = todos.flatMap((todo, index) =>
      todo.status === "cancelled"
        ? []
        : [
            {
              id: `${nativeId}:${index + 1}`,
              text: todo.content.trim() || `Todo ${index + 1}`,
              status:
                todo.status === "completed"
                  ? "completed"
                  : todo.status === "in_progress"
                    ? "running"
                    : "pending",
            },
          ],
    );
    const base = itemBase(state, turn, nativeId, "completed", startedAt, now, now);
    yield* emitNode(state, turn, nativeId, "todo_list", "completed", startedAt, now);
    yield* emit({
      type: "plan.updated",
      driver,
      plan: {
        id: turn.todoPlanId,
        threadId: turn.input.threadId,
        runId: turn.input.runId,
        nodeId: base.nodeId,
        kind: "todo_list",
        status: steps.every((step) => step.status === "completed") ? "completed" : "active",
        steps,
      },
    });
    yield* emit({
      type: "turn_item.updated",
      driver,
      turnItem: {
        ...base,
        type: "todo_list",
        title: "Todo list",
        planId: turn.todoPlanId,
        steps,
      },
    });
  });

  const emitCompaction = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    status: "running" | "completed" | "failed" | "interrupted",
    summary?: string,
  ) {
    const compaction = turn.compaction;
    if (compaction === undefined) return;
    const updatedAt = yield* DateTime.now;
    const completedAt = status === "running" ? null : updatedAt;
    yield* emit({
      type: "turn_item.updated",
      driver,
      turnItem: {
        ...itemBase(
          state,
          turn,
          compaction.nativeId,
          status,
          compaction.startedAt,
          completedAt,
          updatedAt,
        ),
        nodeId: turn.input.rootNodeId,
        type: "compaction",
        driver,
        title:
          status === "running"
            ? "Compacting context"
            : status === "completed"
              ? "Context compacted"
              : status === "failed"
                ? "Compaction failed"
                : "Compaction interrupted",
        ...(summary === undefined || summary.length === 0 ? {} : { summary }),
      },
    });
    // The pre-compaction step would otherwise settle the turn as its newest usage.
    if (status === "completed") turn.lastStep = undefined;
    if (status === "completed" && state.providerThread.contextUsage !== null) {
      state.providerThread = {
        ...state.providerThread,
        contextUsage: null,
        updatedAt,
      };
      yield* emitProviderThread(state);
    }
    if (status !== "running") turn.compaction = undefined;
  });

  const emitRetry = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    status: "running" | TurnTerminal["status"],
    failure?: ProviderFailure,
  ) {
    const retry = turn.retry;
    if (retry === undefined) return;
    yield* emit({
      type: "turn_item.updated",
      driver,
      turnItem: makeProviderRetryTurnItem({
        driver,
        threadId: turn.input.threadId,
        runId: turn.input.runId,
        nodeId: turn.input.rootNodeId,
        providerThreadId: state.providerThread.id,
        providerTurnId: turn.providerTurn.id,
        itemOrdinal: ordinalOf(turn, `terminal-failure:${turn.providerTurn.id}`),
        failure: failure ?? retry.failure,
        retry: retry.retry,
        status,
        startedAt: retry.startedAt,
        updatedAt: yield* DateTime.now,
      }),
    });
  });

  const updateRetry = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    { attempt, error }: Pick<EventOf<"session.retry.scheduled">["data"], "attempt" | "error">,
    delayMs: number,
  ) {
    turn.retry = {
      retry: {
        // OpenCode counts the first request as attempt 1, so its first retry is attempt 2.
        attempt: Math.max(1, attempt - 1),
        maxAttempts: null,
        retryDelayMs: Math.max(0, Math.trunc(delayMs)),
      },
      failure: makeProviderFailure({
        message: readableProviderErrorMessage(error.message, error.status, error.response?.body),
        code: error.type,
        class: isUsageLimit(error) ? "usage_limit" : "provider_error",
        retryable: true,
      }),
      startedAt: turn.retry?.startedAt ?? (yield* DateTime.now),
    };
    yield* emitRetry(state, turn, "running");
  });
  return {
    ordinalOf,
    itemBase,
    emitNode,
    emitText,
    emitDeliveredReport,
    emitExternalPrompt,
    emitTodo,
    emitCompaction,
    emitRetry,
    updateRetry,
  };
};

export type OpenCode2SessionTurnItems = ReturnType<typeof makeOpenCode2SessionTurnItems>;
