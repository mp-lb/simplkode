import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { AcpToolCallState } from "../../runtimeModel.ts";
import type { ActiveAcpTurn } from "../sessionState.ts";
import { acpSubagentStatusBlocksTurnSettlement, type ActiveAcpSubagent } from "../subagents.ts";
import { toolStatus } from "../tools.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionSubagents } from "./subagents.ts";

/** Background work that holds a settled prompt's turn open, and rearming its deferred finalize. */
export const makeAcpSessionBackgroundWork = (
  ctx: AcpSessionInput & AcpSessionIds & AcpSessionState & AcpSessionSubagents,
) => {
  const {
    agentRequests,
    defersFinalizeForBackgroundWorkCell,
    emitSubagent,
    emitToolCell,
    flavor,
    midTurnUnreportedCompletedTaskIds,
    scheduleDeferredFinalizeCell,
    sessionScope,
  } = ctx;
  const hasDeferredBackgroundWork = (
    context: ActiveAcpTurn,
    ignoreTool?: (tool: AcpToolCallState) => boolean,
  ): boolean => {
    if (flavor.wakeOnDetachedRequest && agentRequests.size > 0) return true;
    if (flavor.toolOutlivesPrompt !== undefined) {
      // A tool that never started has nothing to report later.
      for (const tool of context.tools.values()) {
        if (ignoreTool?.(tool) === true) continue;
        if (toolStatus(tool.status) === "running" && flavor.toolOutlivesPrompt(tool))
          return true;
      }
    }
    if (context.awaitingBackgroundHydration.size > 0) return true;
    if (context.pendingInjectedReport.size > 0) return true;
    for (const [taskId, toolCallId] of context.toolCallIdsByBackgroundTaskId) {
      if (context.persistentBackgroundTaskIds.has(taskId)) continue;
      // Commands are as often a dev server as a wait; only their wake follows up.
      if (context.backgroundCommands.has(taskId)) continue;
      const tool = context.tools.get(toolCallId);
      if (tool === undefined) continue;
      const status = toolStatus(tool.status);
      if (status === "pending" || status === "running") return true;
    }
    // finalizeTurn idles these subagents, so waiting on them would never settle.
    if (
      flavor.subagentsIdleOnTurnCompletion === true &&
      flavor.subagentsOutlivingPrompt === undefined
    )
      return false;
    for (const subagent of context.subagents.values()) {
      if (acpSubagentStatusBlocksTurnSettlement(subagent.task.status)) {
        return true;
      }
    }
    return false;
  };

  const idleReportedSubagents = Effect.fn("AcpAdapter.idleReportedSubagents")(function* (
    context: ActiveAcpTurn,
  ) {
    if (flavor.subagentsOutlivingPrompt === undefined) return;
    const nativeTaskId = (subagent: ActiveAcpSubagent) =>
      subagent.task.nativeTaskRef?.nativeId ?? String(subagent.task.id);
    const running = [...context.subagents.values()].filter((subagent) =>
      acpSubagentStatusBlocksTurnSettlement(subagent.task.status),
    );
    if (running.length === 0) return;
    const atWork = yield* flavor.subagentsOutlivingPrompt({
      sessionId: context.nativeThreadId,
      nativeTaskIds: running.map(nativeTaskId),
    });
    if (context.finalized) return;
    for (const subagent of running) {
      if (
        atWork.includes(nativeTaskId(subagent)) ||
        !acpSubagentStatusBlocksTurnSettlement(subagent.task.status)
      )
        continue;
      yield* emitSubagent(context, {
        nativeTaskId: nativeTaskId(subagent),
        prompt: subagent.task.prompt,
        title: subagent.task.title,
        model: subagent.task.model,
        status: "idle",
        childSessionId: subagent.childSessionId,
        result: null,
      });
    }
  });

  const hasSurvivingBackgroundWork = (context: ActiveAcpTurn): boolean =>
    [...context.toolCallIdsByBackgroundTaskId.values()].some((toolCallId) => {
      const tool = context.tools.get(toolCallId);
      const status = tool === undefined ? undefined : toolStatus(tool.status);
      return status === "pending" || status === "running";
    }) ||
    [...context.subagents.values()].some((subagent) =>
      acpSubagentStatusBlocksTurnSettlement(subagent.task.status),
    );

  const rearmDeferredFinalize =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (context: ActiveAcpTurn) {
      if (!defersFinalizeForBackgroundWorkCell.value) return;
      if (!context.promptSettled || context.finalized) return;
      if (hasDeferredBackgroundWork(context)) return;
      yield* scheduleDeferredFinalizeCell.value(context);
    });

  const markAwaitingBackgroundHydration =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (context: ActiveAcpTurn, taskId: string) {
      if (context.awaitingBackgroundHydration.has(taskId)) return;
      context.awaitingBackgroundHydration.add(taskId);
      yield* Effect.gen(function* () {
        yield* Effect.sleep("60000 millis");
        if (context.finalized || !context.awaitingBackgroundHydration.has(taskId)) return;
        context.awaitingBackgroundHydration.delete(taskId);
        const toolCallId = context.toolCallIdsByBackgroundTaskId.get(taskId);
        const tool = toolCallId !== undefined ? context.tools.get(toolCallId) : undefined;
        if (tool !== undefined) {
          const status = toolStatus(tool.status);
          if (status === "pending" || status === "running") {
            yield* emitToolCell.value(context, { ...tool, status: "completed" });
          }
        }
        yield* rearmDeferredFinalize(context);
      }).pipe(Effect.forkIn(sessionScope), Effect.asVoid);
    });

  const markPendingInjectedReport =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (context: ActiveAcpTurn, taskId: string) {
      if (!context.promptSettled) return;
      if (context.pendingInjectedReport.has(taskId)) return;
      context.pendingInjectedReport.add(taskId);
      yield* Effect.gen(function* () {
        yield* Effect.sleep("25000 millis");
        if (context.finalized || !context.pendingInjectedReport.has(taskId)) return;
        context.pendingInjectedReport.delete(taskId);
        yield* rearmDeferredFinalize(context);
      }).pipe(Effect.forkIn(sessionScope), Effect.asVoid);
    });

  const clearMidTurnUnreportedTaskIds = (taskIds: ReadonlyArray<string>) =>
    Ref.update(midTurnUnreportedCompletedTaskIds, (current) => {
      let next: Set<string> | null = null;
      for (const taskId of taskIds) {
        if (!current.has(taskId)) continue;
        if (next === null) next = new Set(current);
        next.delete(taskId);
      }
      return next ?? current;
    });
  return {
    hasDeferredBackgroundWork,
    idleReportedSubagents,
    hasSurvivingBackgroundWork,
    rearmDeferredFinalize,
    markAwaitingBackgroundHydration,
    markPendingInjectedReport,
    clearMidTurnUnreportedTaskIds,
  };
};

export type AcpSessionBackgroundWork = ReturnType<typeof makeAcpSessionBackgroundWork>;
