import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type {
  ModelSelection,
  ProviderSession,
  ProviderThread,
  ThreadProjection,
} from "@mp-lb/simplcode-contracts";
import { modelSelectionsEqual } from "@mp-lb/simplcode-shared/model";
import {
  sessionsReleasedByFreshContext,
  uniqueSessions,
} from "../../providerSessions/providerThreadSelection.ts";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import { nextRunOrdinal } from "../runHelpers.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { DispatchRefs, MessageDispatchCommand } from "./types.ts";

/** A move to another provider instance, for a run that keeps its context. */
export interface ProviderSwitch {
  readonly from: ProviderThread;
  readonly canResumeAcrossInstances: boolean;
}

/**
 * Prepares a run that starts now: records the thread's new model, allocates the run, plans a
 * provider switch and picks the provider sessions it detaches.
 */
export const makeImmediateStart = (ctx: OrchestratorContext) => {
  const {
    emit,
    idAllocator,
    mapDispatchError,
    providerSwitchService,
    sessionHasBackgroundWork,
  } = ctx;

  const recordThreadModelSelection = Effect.fnUntraced(function* (
    { command, events }: DispatchRefs,
    projection: ThreadProjection,
    modelSelection: ModelSelection,
  ) {
    const now = yield* DateTime.now;
    if (
      !modelSelectionsEqual(projection.thread.modelSelection, modelSelection) ||
      projection.thread.providerInstanceId !== modelSelection.instanceId
    ) {
      yield* emit(
        events,
        command,
      )({
        type:
          projection.thread.providerInstanceId === modelSelection.instanceId
            ? "thread.model-selection-updated"
            : "thread.provider-switched",
        threadId: command.threadId,
        providerInstanceId: modelSelection.instanceId,
        occurredAt: now,
        payload: {
          ...projection.thread,
          providerInstanceId: modelSelection.instanceId,
          modelSelection,
          updatedAt: now,
        },
      });
    }
    return now;
  });

  const planProviderSwitch = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    activeProviderThread: ProviderThread | undefined,
    modelSelection: ModelSelection,
    freshContext: boolean,
  ) {
    const isProviderSwitch =
      activeProviderThread !== undefined &&
      activeProviderThread.providerInstanceId !== modelSelection.instanceId;
    // Account overlays share native history. Selection commands may already
    // have updated the app thread, so classify against the native thread's owner.
    const providerSwitchPlan = isProviderSwitch
      ? yield* providerSwitchService
          .plan({
            projection: {
              ...projection,
              thread: {
                ...projection.thread,
                modelSelection: {
                  ...projection.thread.modelSelection,
                  instanceId: activeProviderThread.providerInstanceId,
                },
              },
            },
            targetModelSelection: modelSelection,
          })
          .pipe(mapDispatchError(command))
      : null;
    const canResumeAcrossInstances =
      !freshContext &&
      isProviderSwitch &&
      activeProviderThread.nativeThreadRef !== null &&
      providerSwitchPlan?.transition.type === "restart_and_resume";
    const providerSwitch: ProviderSwitch | undefined = isProviderSwitch
      ? { from: activeProviderThread, canResumeAcrossInstances }
      : undefined;
    return { providerSwitch, providerSwitchPlan };
  });

  const collectSessionsToDetach = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    activeProviderThread: ProviderThread | undefined,
    releaseProviderSessionIds: ReadonlyArray<ProviderSession["id"]> | undefined,
    freshContext: boolean,
  ) {
    const releasableSessions = uniqueSessions([
      ...projection.providerSessions.filter(
        (session) =>
          releaseProviderSessionIds?.includes(session.id) &&
          session.status !== "stopped" &&
          session.status !== "error",
      ),
      ...(freshContext ? sessionsReleasedByFreshContext(projection, activeProviderThread) : []),
    ]);
    const sessionsToDetach: Array<ProviderSession> = [];
    for (const detaching of releasableSessions) {
      if (yield* sessionHasBackgroundWork(detaching, projection.providerThreads)) {
        // A schedule has nobody to wait or press Stop; like a queued fresh start, leave it running.
        if (freshContext && command.scheduledTaskId !== undefined) continue;
        return yield* new OrchestratorDispatchError({
          commandId: command.commandId,
          commandType: command.type,
          cause: freshContext
            ? "The current session is still running background agents or commands, and a fresh session would end them. Wait for them to finish, or press Stop, then send the message again."
            : "The previous provider is still running background agents or commands, and switching would end them. Wait for them to finish, or press Stop, then send the message again.",
        });
      }
      sessionsToDetach.push(detaching);
    }
    return sessionsToDetach;
  });

  const prepareImmediateStart = Effect.fnUntraced(function* (input: {
    readonly refs: DispatchRefs;
    readonly projection: ThreadProjection;
    readonly activeProviderThread: ProviderThread | undefined;
    readonly modelSelection: ModelSelection;
    readonly freshContext: boolean;
  }) {
    const { refs, projection, activeProviderThread, modelSelection, freshContext } = input;
    const { command } = refs;
    const now = yield* recordThreadModelSelection(refs, projection, modelSelection);
    const ordinal = nextRunOrdinal(projection);
    const runId = idAllocator.derive.run({ threadId: command.threadId, ordinal });
    const { providerSwitch, providerSwitchPlan } = yield* planProviderSwitch(
      command,
      projection,
      activeProviderThread,
      modelSelection,
      freshContext,
    );
    const sessionsToDetach = yield* collectSessionsToDetach(
      command,
      projection,
      activeProviderThread,
      providerSwitchPlan?.releaseProviderSessionIds,
      freshContext,
    );
    return { now, ordinal, runId, providerSwitch, sessionsToDetach };
  });

  return { prepareImmediateStart };
};
