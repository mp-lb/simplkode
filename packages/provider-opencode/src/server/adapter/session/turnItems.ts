import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import type { Part as OpenCodePart, Todo as OpenCodeTodo, ToolPart } from "@opencode-ai/sdk/v2";
import type { ConversationMessage, PlanStep, TurnItem } from "@mp-lb/simplcode-contracts";
import { mcpToolPresentation } from "@mp-lb/simplcode-provider-core/server/mcpToolPresentation";
import { openCodeToolOutput, openCodeToolTurnItem } from "../../toolItems.ts";
import { OPENCODE_PROVIDER } from "../constants.ts";
import type { ActiveOpenCodeTurn, OpenCodeThreadState } from "../sessionState.ts";
import { providerRef } from "../threads.ts";
import { dateTimeFromEpoch } from "../fields.ts";
import {
  toolCompletedAt,
  toolInput,
  toolOutput,
  toolStartedAt,
  toolStatus,
  toolTitle,
} from "../tools.ts";
import type { OpenCodeSessionInput } from "../adapterContext.ts";
import type { OpenCodeSessionConnection } from "./connection.ts";
import type { OpenCodeSessionEvents } from "./events.ts";
import type { OpenCodeSessionSubagents } from "./subagents.ts";

/** Turn items: text, tool calls, to-do lists and compactions. */
export const makeOpenCodeSessionTurnItems = (
  ctx: OpenCodeSessionInput
    & OpenCodeSessionConnection
    & OpenCodeSessionEvents
    & OpenCodeSessionSubagents,
) => {
  const {
    client,
    emitProviderEvent,
    emitSubagent,
    idAllocator,
    itemOrdinal,
    updateProviderThread,
  } = ctx;
  const emitTextPart = Effect.fnUntraced(function* (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
    part: Extract<OpenCodePart, { type: "text" | "reasoning" }>,
    forceCompleted = false,
  ) {
    if (part.type === "text" && (part.ignored === true || part.synthetic === true)) return;
    if (part.text.length === 0) return;
    const emittedAt = yield* DateTime.now;
    const isCompleted = forceCompleted || part.time?.end !== undefined;
    const startedAt = dateTimeFromEpoch(part.time?.start, emittedAt);
    const completedAt = isCompleted ? dateTimeFromEpoch(part.time?.end, emittedAt) : null;
    const nativeItemRef = providerRef(part.id);
    const nodeId = idAllocator.derive.nodeFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId: part.id,
    });
    const turnItemId = idAllocator.derive.turnItemFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId: part.id,
    });
    const ordinal = itemOrdinal(turn, part.id);
    yield* emitProviderEvent({
      type: "node.updated",
      driver: OPENCODE_PROVIDER,
      node: {
        id: nodeId,
        threadId: turn.threadId,
        runId: turn.runId,
        parentNodeId: turn.rootNodeId,
        rootNodeId: turn.rootNodeId,
        kind: part.type === "text" ? "assistant_message" : "reasoning",
        status: isCompleted ? "completed" : "running",
        countsForRun: false,
        providerThreadId: state.providerThread.id,
        providerTurnId: turn.providerTurnId,
        nativeItemRef,
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt,
        completedAt,
      },
    });
    if (part.type === "text") {
      const messageId = idAllocator.derive.messageFromProviderItem({
        driver: OPENCODE_PROVIDER,
        nativeItemId: part.id,
      });
      const message: ConversationMessage = {
        createdBy: "agent",
        creationSource: "provider",
        id: messageId,
        threadId: turn.threadId,
        runId: turn.runId,
        nodeId,
        role: "assistant",
        text: part.text,
        attachments: [],
        streaming: !isCompleted,
        createdAt: startedAt,
        updatedAt: emittedAt,
      };
      yield* emitProviderEvent({
        type: "message.updated",
        driver: OPENCODE_PROVIDER,
        message,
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
          ordinal,
          status: isCompleted ? "completed" : "running",
          title: null,
          startedAt,
          completedAt,
          updatedAt: emittedAt,
          type: "assistant_message",
          messageId,
          text: part.text,
          streaming: !isCompleted,
        },
      });
      return;
    }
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
        ordinal,
        status: isCompleted ? "completed" : "running",
        title: null,
        startedAt,
        completedAt,
        updatedAt: emittedAt,
        type: "reasoning",
        text: part.text,
        streaming: !isCompleted,
      },
    });
  });

  const emitToolPart = Effect.fnUntraced(function* (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
    part: ToolPart,
  ) {
    const normalizedTool = part.tool.toLowerCase();
    if (normalizedTool === "task") {
      yield* emitSubagent(state, turn, part);
      return;
    }
    if (normalizedTool === "question") return;
    const now = yield* DateTime.now;
    const status = toolStatus(part);
    const startedAt = toolStartedAt(part, now);
    const completedAt = toolCompletedAt(part, now);
    const nativeItemRef = providerRef(part.id);
    const nodeId = idAllocator.derive.nodeFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId: part.id,
    });
    const turnItemId = idAllocator.derive.turnItemFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId: part.id,
    });
    const base = {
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
      title: toolTitle(part),
      startedAt,
      completedAt,
      updatedAt: now,
    } satisfies Pick<
      TurnItem,
      | "id"
      | "threadId"
      | "runId"
      | "nodeId"
      | "providerThreadId"
      | "providerTurnId"
      | "nativeItemRef"
      | "parentItemId"
      | "ordinal"
      | "status"
      | "title"
      | "startedAt"
      | "completedAt"
      | "updatedAt"
    >;
    const input = toolInput(part);
    const output = toolOutput(part);
    const isNativeTool = part.tool === "code_search" || part.tool === "apply_patch";
    if (!isNativeTool && part.tool.includes("_") && turn.mcpServerNames === undefined) {
      const serverNames = yield* OpenCodeRuntime.runOpenCodeSdk("mcp.status", (signal) =>
        client.mcp.status(undefined, { signal, throwOnError: true }),
      ).pipe(
        Effect.timeout("1 second"),
        Effect.map((response) => Object.keys(response.data ?? {})),
        Effect.catch(() => Effect.void),
      );
      if (serverNames !== undefined) turn.mcpServerNames = serverNames;
    }
    const matchingServers = turn.mcpServerNames?.filter(
      (name) =>
        !isNativeTool && part.tool.startsWith(`${name.replace(/[^a-zA-Z0-9_-]/g, "_")}_`),
    );
    const serverName = matchingServers?.length === 1 ? matchingServers[0] : undefined;
    const presentation =
      serverName === undefined
        ? {}
        : mcpToolPresentation({
            serverName,
            toolName: part.tool.slice(serverName.replace(/[^a-zA-Z0-9_-]/g, "_").length + 1),
            title: toolTitle(part) === part.tool ? undefined : toolTitle(part),
          });
    const files =
      part.state.status === "completed"
        ? part.state.attachments?.map((file) => ({ uri: file.url, mime: file.mime }))
        : undefined;
    const turnItem: TurnItem = matchingServers?.length
      ? {
          ...base,
          type: "dynamic_tool",
          ...presentation,
          toolName: part.tool,
          input,
          ...(output === undefined && !files?.length
            ? {}
            : { output: openCodeToolOutput(output, files) }),
        }
      : openCodeToolTurnItem(base, {
          name: part.tool,
          input,
          output,
          files,
          completedMetadata:
            part.state.status === "completed" ? part.state.metadata : undefined,
        });
    yield* emitProviderEvent({
      type: "node.updated",
      driver: OPENCODE_PROVIDER,
      node: {
        id: nodeId,
        threadId: turn.threadId,
        runId: turn.runId,
        parentNodeId: turn.rootNodeId,
        rootNodeId: turn.rootNodeId,
        kind: "tool_call",
        status: status.node,
        countsForRun: false,
        providerThreadId: state.providerThread.id,
        providerTurnId: turn.providerTurnId,
        nativeItemRef,
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt,
        completedAt,
      },
    });
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: OPENCODE_PROVIDER,
      turnItem,
    });
  });

  const emitTodo = Effect.fnUntraced(function* (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
    todos: ReadonlyArray<OpenCodeTodo>,
  ) {
    const now = yield* DateTime.now;
    if (turn.planId === null) {
      turn.planId = yield* idAllocator.allocate.plan({
        threadId: turn.threadId,
        ...(turn.runId === null ? {} : { runId: turn.runId }),
        driver: OPENCODE_PROVIDER,
      });
    }
    const planId = turn.planId;
    const nativeItemId = `${state.nativeSessionId}:todo:${turn.providerTurnId}`;
    const nodeId = idAllocator.derive.nodeFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId,
    });
    const turnItemId = idAllocator.derive.turnItemFromProviderItem({
      driver: OPENCODE_PROVIDER,
      nativeItemId,
    });
    // A cancelled todo is not outstanding work, and plan steps have no
    // cancelled status, so drop it rather than show it as pending.
    const steps: Array<PlanStep> = todos.flatMap((todo, index) =>
      todo.status === "cancelled"
        ? []
        : [
            {
              id: `${nativeItemId}:${index + 1}`,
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
    const completed = todos.length > 0 && steps.every((step) => step.status === "completed");
    yield* emitProviderEvent({
      type: "node.updated",
      driver: OPENCODE_PROVIDER,
      node: {
        id: nodeId,
        threadId: turn.threadId,
        runId: turn.runId,
        parentNodeId: turn.rootNodeId,
        rootNodeId: turn.rootNodeId,
        kind: "todo_list",
        status: completed ? "completed" : "running",
        countsForRun: false,
        providerThreadId: state.providerThread.id,
        providerTurnId: turn.providerTurnId,
        nativeItemRef: providerRef(nativeItemId, "weak"),
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt: turn.startedAt,
        completedAt: completed ? now : null,
      },
    });
    yield* emitProviderEvent({
      type: "plan.updated",
      driver: OPENCODE_PROVIDER,
      plan: {
        id: planId,
        threadId: turn.threadId,
        runId: turn.runId,
        nodeId,
        status: completed ? "completed" : "active",
        kind: "todo_list",
        steps,
      },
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
        nativeItemRef: providerRef(nativeItemId, "weak"),
        parentItemId: null,
        ordinal: itemOrdinal(turn, nativeItemId),
        status: completed ? "completed" : "running",
        title: "Todo list",
        startedAt: turn.startedAt,
        completedAt: completed ? now : null,
        updatedAt: now,
        type: "todo_list",
        planId,
        steps,
      },
    });
  });

  const emitCompactionItem = Effect.fn("OpenCodeAdapter.emitCompactionItem")(function* (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
  ) {
    const nativeItemId = `${turn.providerTurnId}:compaction`;
    if (turn.itemOrdinals.has(nativeItemId)) return;
    const now = yield* DateTime.now;
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: OPENCODE_PROVIDER,
      turnItem: {
        id: idAllocator.derive.turnItemFromProviderItem({
          driver: OPENCODE_PROVIDER,
          nativeItemId,
        }),
        threadId: turn.threadId,
        runId: turn.runId,
        nodeId: turn.rootNodeId,
        providerThreadId: state.providerThread.id,
        providerTurnId: turn.providerTurnId,
        nativeItemRef: providerRef(nativeItemId, "weak"),
        parentItemId: null,
        ordinal: itemOrdinal(turn, nativeItemId),
        type: "compaction",
        driver: OPENCODE_PROVIDER,
        status: "completed",
        title: "Context compacted",
        startedAt: turn.startedAt,
        completedAt: now,
        updatedAt: now,
      },
    });
    // The pre-compaction step would otherwise settle the turn as its newest usage.
    turn.usage.lastStep = null;
    if (state.providerThread.contextUsage !== null) {
      yield* updateProviderThread(state, { contextUsage: null });
    }
  });
  return { emitTextPart, emitToolPart, emitTodo, emitCompactionItem };
};

export type OpenCodeSessionTurnItems = ReturnType<typeof makeOpenCodeSessionTurnItems>;
