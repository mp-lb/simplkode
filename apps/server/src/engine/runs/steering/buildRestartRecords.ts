import * as Effect from "effect/Effect";
import type { ExecutionNode, Run, RunAttempt } from "@mp-lb/simplcode-contracts";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { SteerRestartPlan, SteerState } from "./steerIntoRunTypes.ts";

/** Building a steering restart's records: the restarted run, its next attempt and root node, and the root node's checkpoint scope. */
export const makeBuildRestartRecords = (ctx: OrchestratorContext) => {
  const { checkpointService, runtimePolicy } = ctx;
  const buildRestartRecords = Effect.fnUntraced(function* (
    { input, now, targetRun, session }: SteerState,
    {
      attemptOrdinal,
      nextAttemptId,
      nextRootNodeId,
      restartProviderThread,
      restartHandoff,
    }: SteerRestartPlan,
  ) {
    const resolvedRuntimePolicy = yield* runtimePolicy
      .resolve({ thread: input.projection.thread, modelSelection: input.modelSelection })
      .pipe(
        Effect.mapError(
          (cause) =>
            new OrchestratorDispatchError({
              commandId: input.command.commandId,
              commandType: input.command.type,
              cause,
            }),
        ),
      );
    const checkpointScope = yield* checkpointService
      .prepareRootRunScope({
        threadId: input.command.threadId,
        runId: targetRun.id,
        rootNodeId: nextRootNodeId,
        providerThreadId: restartProviderThread.id,
        cwd:
          resolvedRuntimePolicy.cwd ??
          input.projection.thread.cwd ??
          session.providerSession.cwd,
        createdAt: now,
      })
      .pipe(
        Effect.mapError(
          (cause) =>
            new OrchestratorDispatchError({
              commandId: input.command.commandId,
              commandType: input.command.type,
              cause,
            }),
        ),
      );
    const restartedRun: Run = {
      ...targetRun,
      providerInstanceId: input.modelSelection.instanceId,
      modelSelection: input.modelSelection,
      providerThreadId: restartProviderThread.id,
      rootNodeId: nextRootNodeId,
      activeAttemptId: nextAttemptId,
      userMessageId: input.messageId,
      status: "starting",
      contextHandoffId: restartHandoff?.id ?? targetRun.contextHandoffId,
    };
    const nextAttempt: RunAttempt = {
      id: nextAttemptId,
      runId: targetRun.id,
      attemptOrdinal,
      rootNodeId: nextRootNodeId,
      providerInstanceId: input.modelSelection.instanceId,
      providerThreadId: restartProviderThread.id,
      providerTurnId: null,
      reason: "steering_restart",
      status: "pending",
      startedAt: null,
      completedAt: null,
    };
    const nextRootNode: ExecutionNode = {
      id: nextRootNodeId,
      threadId: input.command.threadId,
      runId: targetRun.id,
      parentNodeId: null,
      rootNodeId: nextRootNodeId,
      kind: "root_turn",
      status: "pending",
      countsForRun: true,
      providerThreadId: restartProviderThread.id,
      providerTurnId: null,
      nativeItemRef: null,
      runtimeRequestId: null,
      checkpointScopeId: checkpointScope.id,
      startedAt: null,
      completedAt: null,
    };
    return { checkpointScope, restartedRun, nextAttempt, nextRootNode };
  });
  return { buildRestartRecords };
};

export type SteerRestartRecords = Effect.Success<
  ReturnType<ReturnType<typeof makeBuildRestartRecords>["buildRestartRecords"]>
>;
