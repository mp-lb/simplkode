import * as Effect from "effect/Effect";
import type {
  ModelSelection,
  ProviderThread,
  RunId,
  ThreadProjection,
} from "@mp-lb/simplkode-contracts";
import type * as DateTime from "effect/DateTime";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import { contextBoundaryOrdinal } from "../../providerSessions/contextBoundary.ts";
import {
  isHandoffSourceRun,
  lastDeliveredRunForProviderThread,
} from "../../providerSessions/providerThreadSelection.ts";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { MessageDispatchCommand } from "./types.ts";

type ProviderCapabilities = Effect.Success<
  ReturnType<ProviderAdapter.ProviderAdapter["Service"]["getCapabilities"]>
>;

/**
 * Hands the target provider what ran since it last saw the thread, unless it resumes the same
 * native thread, and activates the provider thread the run continues.
 */
export const makeProviderSwitchHandoff = (ctx: OrchestratorContext) => {
  const { commandPolicy, contextHandoffService, mapDispatchError, readHandoffItems } = ctx;

  const prepareProviderSwitchHandoff = Effect.fnUntraced(function* (input: {
    readonly command: MessageDispatchCommand;
    readonly projection: ThreadProjection;
    readonly modelSelection: ModelSelection;
    readonly capabilities: ProviderCapabilities;
    readonly targetProviderThread: ProviderThread | undefined;
    readonly ensuredProviderThread: ProviderThread;
    readonly canResumeAcrossInstances: boolean;
    readonly runId: RunId;
    readonly ordinal: number;
    readonly now: DateTime.Utc;
  }) {
    const { command, projection, modelSelection, capabilities, targetProviderThread } = input;
    const { ensuredProviderThread, canResumeAcrossInstances, runId, ordinal, now } = input;
    const contextBoundary = contextBoundaryOrdinal(projection);
    const latestHandoffRun = projection.runs.findLast(isHandoffSourceRun);
    const targetLastCompletedRun =
      targetProviderThread === undefined
        ? undefined
        : lastDeliveredRunForProviderThread(projection, targetProviderThread.id);
    const providerSwitchCoveredRuns =
      canResumeAcrossInstances || latestHandoffRun === undefined
        ? []
        : projection.runs.filter(
            (run) =>
              isHandoffSourceRun(run) &&
              run.ordinal >= contextBoundary &&
              run.ordinal > (targetLastCompletedRun?.ordinal ?? 0) &&
              run.ordinal <= latestHandoffRun.ordinal,
          );
    const providerSwitchNeedsFullContext =
      targetProviderThread === undefined || targetProviderThread.nativeThreadRef === null;
    const providerSwitchItems =
      providerSwitchCoveredRuns.length === 0
        ? []
        : [
            ...(yield* readHandoffItems(
              command.threadId,
              providerSwitchCoveredRuns.map((run) => run.id),
            )),
          ];
    const needsProviderSwitchHandoff =
      providerSwitchCoveredRuns.length > 0 && latestHandoffRun !== undefined;
    if (needsProviderSwitchHandoff) {
      yield* mapDispatchError(command)(
        commandPolicy.ensureContextHandoff({
          commandId: command.commandId,
          threadId: command.threadId,
          providerInstanceId: modelSelection.instanceId,
          capabilities,
          strategy: providerSwitchNeedsFullContext ? "full_thread_summary" : "delta_context",
        }),
      );
    }
    const providerSwitchHandoff =
      !needsProviderSwitchHandoff || latestHandoffRun === undefined
        ? null
        : yield* contextHandoffService
            .prepareProviderHandoff({
              threadId: command.threadId,
              targetRunId: runId,
              fromProviderThreadIds: Array.from(
                new Set(
                  providerSwitchCoveredRuns.flatMap((run) =>
                    run.providerThreadId === null ? [] : [run.providerThreadId],
                  ),
                ),
              ),
              toProviderThreadId: ensuredProviderThread.id,
              fromProviderInstanceId: latestHandoffRun.providerInstanceId,
              toProviderInstanceId: modelSelection.instanceId,
              coveredRunOrdinals: {
                from: providerSwitchCoveredRuns[0]!.ordinal,
                to: providerSwitchCoveredRuns.at(-1)!.ordinal,
              },
              strategy: providerSwitchNeedsFullContext
                ? "full_thread_summary"
                : "delta_since_target_last_seen",
              items: providerSwitchItems,
              runs: projection.runs,
              createdAt: now,
            })
            .pipe(
              Effect.mapError(
                (cause) =>
                  new OrchestratorDispatchError({
                    commandId: command.commandId,
                    commandType: command.type,
                    cause,
                  }),
              ),
            );
    const providerThread: ProviderThread = {
      ...ensuredProviderThread,
      status: ensuredProviderThread.status === "error" ? "error" : "active",
      firstRunOrdinal: ensuredProviderThread.firstRunOrdinal ?? ordinal,
      lastRunOrdinal: ordinal,
      handoffIds: [
        ...ensuredProviderThread.handoffIds,
        ...(providerSwitchHandoff === null ? [] : [providerSwitchHandoff.id]),
      ],
      updatedAt: now,
    };
    return { providerSwitchCoveredRuns, providerSwitchHandoff, providerThread };
  });

  return { prepareProviderSwitchHandoff };
};

export type ProviderSwitchHandoff = ReturnType<typeof makeProviderSwitchHandoff>;
