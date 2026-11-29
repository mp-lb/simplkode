import * as Effect from "effect/Effect";
import type * as Ref from "effect/Ref";
import {
  isProviderNativeSubagentThread,
  type EngineCommand,
  type DomainEvent,
  type ThreadId,
} from "@mp-lb/simplcode-contracts";
import type { PendingOrchestrationEffect } from "../effects/EffectOutbox.ts";
import {
  OrchestratorProjectionError,
  OrchestratorSubagentThreadReadOnlyError,
} from "../commands/OrchestratorErrors.ts";
import type { OrchestratorContext } from "../commands/orchestratorContext.ts";
import type { QueuedRunStart } from "./queuedRunStart.ts";
import type { RunInterruptCommands } from "./runInterruptCommands.ts";
import type { Steering } from "./steering.ts";
import { continuedDelegatedTaskId } from "./messageDispatch/continuedDelegatedTaskId.ts";
import { makeCurrentProviderStart } from "./messageDispatch/currentProviderStart.ts";
import { makeDispatchModeAdjustments } from "./messageDispatch/dispatchModeAdjustments.ts";
import { makeDispatchModeResolution } from "./messageDispatch/dispatchModeResolution.ts";
import { makeDispatchPlan } from "./messageDispatch/dispatchPlan.ts";
import { makeDispatchProjection } from "./messageDispatch/dispatchProjection.ts";
import { makeImmediateStart } from "./messageDispatch/immediateStart.ts";
import { makeProviderSwitchHandoff } from "./messageDispatch/providerSwitchHandoff.ts";
import { makeProviderSwitchStart } from "./messageDispatch/providerSwitchStart.ts";
import { makeQueuedRun } from "./messageDispatch/queuedRun.ts";
import { makeQueuedRunEvents } from "./messageDispatch/queuedRunEvents.ts";
import { makeRunPlacement } from "./messageDispatch/runPlacement.ts";
import { makeStaleDispatch } from "./messageDispatch/staleDispatch.ts";
import { makeStartedRunEvents } from "./messageDispatch/startedRunEvents.ts";
import { makeSteerIntoActiveRun } from "./messageDispatch/steerIntoActiveRun.ts";
import { makeSwitchedRunEvents } from "./messageDispatch/switchedRunEvents.ts";
import { makeTitleSeeding } from "./messageDispatch/titleSeeding.ts";
import type { DispatchRefs } from "./messageDispatch/types.ts";

/**
 * `message.dispatch`: starts, queues or steers a run for a new message. The steps live in
 * `messageDispatch/`; `dispatchMessage` runs them in order.
 */
export const makeMessageDispatch = (
  ctx: OrchestratorContext &
    QueuedRunStart &
    RunInterruptCommands &
    Steering,
) => {
  const { projectionStore } = ctx;
  const { loadDispatchProjection, reloadForProviderSwitch } = makeDispatchProjection(ctx);
  const { skipStaleWake, skipStaleContinuation } = makeStaleDispatch(ctx);
  const { seedThreadTitle } = makeTitleSeeding(ctx);
  const { planDispatch } = makeDispatchPlan(
    makeDispatchModeResolution(ctx),
    makeDispatchModeAdjustments(ctx),
  );
  const { steerIntoActiveRun } = makeSteerIntoActiveRun(ctx);
  const { resolveRunPlacement, releaseHeldQueue } = makeRunPlacement(ctx);
  const { queueRun } = makeQueuedRun(ctx, makeQueuedRunEvents(ctx));
  const { prepareImmediateStart } = makeImmediateStart(ctx);
  const { startOnCurrentProvider } = makeCurrentProviderStart(ctx, makeStartedRunEvents(ctx));
  const { startWithProviderSwitch } = makeProviderSwitchStart(
    ctx,
    makeProviderSwitchHandoff(ctx),
    makeSwitchedRunEvents(ctx),
  );
  // Providers own native subagent conversations; messages cannot target them, and adapters ask questions on the parent.
  const refuseNativeSubagentMessage = Effect.fnUntraced(function* (
    command: Pick<EngineCommand, "commandId"> & { readonly threadId: ThreadId },
  ) {
    const thread = yield* projectionStore
      .getThread(command.threadId)
      .pipe(
        Effect.mapError(
          (cause) => new OrchestratorProjectionError({ threadId: command.threadId, cause }),
        ),
      );
    if (isProviderNativeSubagentThread(thread)) {
      return yield* new OrchestratorSubagentThreadReadOnlyError({
        commandId: command.commandId,
        threadId: command.threadId,
      });
    }
    return thread;
  });

  const dispatchMessage = Effect.fn("Orchestrator.dispatchMessage")(function* (
    command: Extract<EngineCommand, { readonly type: "message.dispatch" }>,
    events: Ref.Ref<Array<DomainEvent>>,
    effects: Ref.Ref<Array<PendingOrchestrationEffect>>,
  ) {
    const refs: DispatchRefs = { command, events, effects };
    let projection = yield* loadDispatchProjection(command, events);
    if (yield* skipStaleWake(refs, projection)) return;
    projection = yield* reloadForProviderSwitch(command, events, projection);
    if (yield* skipStaleContinuation(refs, projection)) return;
    const continuedTaskId = continuedDelegatedTaskId(command, projection);
    projection = yield* seedThreadTitle(refs, projection);

    const requestedModelSelection = command.modelSelection ?? projection.thread.modelSelection;
    const plan = yield* planDispatch(command, projection, requestedModelSelection);
    const { dispatchMode } = plan;
    if (dispatchMode.type === "steer_active" || dispatchMode.type === "restart_active") {
      yield* steerIntoActiveRun({
        refs,
        projection,
        plan,
        modelSelection: requestedModelSelection,
        targetRunId: dispatchMode.targetRunId,
        forceRestart: dispatchMode.type === "restart_active",
      });
      return;
    }

    const placement = yield* resolveRunPlacement(
      command,
      projection,
      plan,
      requestedModelSelection,
    );
    const heldRunsToRelease = yield* releaseHeldQueue(
      refs,
      projection,
      placement.startsOrQueuesRun,
    );
    if (placement.queueBehindRun !== undefined) {
      return yield* queueRun({
        refs,
        projection,
        plan,
        placement,
        queueBehindRun: placement.queueBehindRun,
        heldRunsToRelease,
        continuedTaskId,
      });
    }

    const { modelSelection } = placement;
    const { now, ordinal, runId, providerSwitch, sessionsToDetach } =
      yield* prepareImmediateStart({
        refs,
        projection,
        activeProviderThread: placement.activeProviderThread,
        modelSelection,
        freshContext: plan.freshContext,
      });
    if (providerSwitch === undefined || plan.freshContext) {
      yield* startOnCurrentProvider({
        refs,
        projection,
        plan,
        activeProviderThread: placement.activeProviderThread,
        followsThreadSelection: placement.followsThreadSelection,
        modelSelection,
        runId,
        ordinal,
        sessionsToDetach,
        continuedTaskId,
        now,
      });
      return;
    }
    yield* startWithProviderSwitch({
      refs,
      projection,
      plan,
      modelSelection,
      providerSwitch,
      runId,
      ordinal,
      sessionsToDetach,
      continuedTaskId,
      now,
    });
  });
  return { refuseNativeSubagentMessage, dispatchMessage };
};

export type MessageDispatch = ReturnType<typeof makeMessageDispatch>;
