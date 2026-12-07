import * as Effect from "effect/Effect";
import type { ContextHandoff, ProviderThread } from "@mp-lb/simplkode-contracts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { PrepareRestartHandoff } from "./prepareRestartHandoff.ts";
import type {
  SteerRestartPlan,
  SteerRestartSessionTransition,
  SteerState,
} from "./steerIntoRunTypes.ts";

/**
 * Planning a steering restart: the run's next attempt and root node, and whether the restart
 * hands the thread off to another provider thread, replaces the provider session, or neither.
 */
export const makePlanSteeringRestart = (
  ctx: OrchestratorContext,
  deps: PrepareRestartHandoff,
) => {
  const { idAllocator, mapDispatchError, providerSwitchService } = ctx;
  const { prepareRestartHandoff } = deps;
  const planSteeringRestart = Effect.fnUntraced(function* (state: SteerState) {
    const {
      input,
      now,
      targetRun,
      rootNodeId,
      providerThread,
      providerInstanceChanged,
      selectionTransition,
    } = state;
    const currentAttempt = input.projection.attempts.find(
      (candidate) => candidate.id === targetRun.activeAttemptId,
    );
    const currentRootNode = input.projection.nodes.find((candidate) => candidate.id === rootNodeId);
    const attemptOrdinal =
      Math.max(
        0,
        ...input.projection.attempts
          .filter((candidate) => candidate.runId === targetRun.id)
          .map((candidate) => candidate.attemptOrdinal),
      ) + 1;
    const nextAttemptId = idAllocator.derive.runAttempt({
      runId: targetRun.id,
      attemptOrdinal,
    });
    const nextRootNodeId = idAllocator.derive.rootNodeAttempt({
      runId: targetRun.id,
      attemptOrdinal,
    });
    let restartProviderThread: ProviderThread = providerThread;
    let restartSessionTransition: SteerRestartSessionTransition | null = null;
    let restartHandoff: ContextHandoff | null = null;
    const canResumeAcrossInstances =
      providerInstanceChanged &&
      providerThread.nativeThreadRef !== null &&
      (yield* providerSwitchService
        .plan({
          projection: {
            ...input.projection,
            thread: { ...input.projection.thread, modelSelection: targetRun.modelSelection },
          },
          targetModelSelection: input.modelSelection,
        })
        .pipe(mapDispatchError(input.command))).transition.type === "restart_and_resume";
    const requiresProviderThreadHandoff =
      (providerInstanceChanged && !canResumeAcrossInstances) ||
      selectionTransition?.type === "create_with_handoff";
    const requiresProviderSessionRestart =
      canResumeAcrossInstances || selectionTransition?.type === "restart_session";
    if (requiresProviderThreadHandoff) {
      const handoff = yield* prepareRestartHandoff(state, attemptOrdinal);
      restartHandoff = handoff.restartHandoff;
      restartProviderThread = handoff.restartProviderThread;
      restartSessionTransition = { type: "detach" };
    } else if (requiresProviderSessionRestart) {
      const nextProviderSessionId = yield* mapDispatchError(input.command)(
        idAllocator.allocate.providerSession({
          providerInstanceId: input.modelSelection.instanceId,
          threadId: input.command.threadId,
        }),
      );
      restartProviderThread = {
        ...providerThread,
        providerInstanceId: input.modelSelection.instanceId,
        providerSessionId: nextProviderSessionId,
        status: "not_loaded",
        updatedAt: now,
      };
      restartSessionTransition = {
        type: "replace",
        replacementProviderSessionId: nextProviderSessionId,
      };
    }
    return {
      currentAttempt,
      currentRootNode,
      attemptOrdinal,
      nextAttemptId,
      nextRootNodeId,
      restartProviderThread,
      restartSessionTransition,
      restartHandoff,
      requiresProviderThreadHandoff,
      requiresProviderSessionRestart,
    } satisfies SteerRestartPlan;
  });
  return { planSteeringRestart };
};
