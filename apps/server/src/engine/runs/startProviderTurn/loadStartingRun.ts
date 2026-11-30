import * as Effect from "effect/Effect";
import type { Run } from "@mp-lb/simplcode-contracts";
import { unsentManualContinuationSource } from "@mp-lb/simplcode-shared/engineManualContinuation";
import { ProviderTurnStartError } from "../turnStartFailures.ts";
import type { TurnStartContext } from "../turnStartContext.ts";
import { pendingHandoffsForRun } from "./pendingHandoffsForRun.ts";
import type { StartingRun, TurnStartInput } from "./turnStartState.ts";

/**
 * Reads a run's turn start projection and finds its execution state. Returns undefined when the
 * run is no longer starting.
 */
export const makeLoadStartingRun = (ctx: TurnStartContext) => {
  const { projectionStore } = ctx;
  return Effect.fnUntraced(function* (
    input: TurnStartInput,
    captureStartingRun: (run: Run) => void,
  ) {
    const { runId } = input;
    const projection = yield* projectionStore.getTurnStartContext(input.threadId, runId);
    const run = projection.runs.find((candidate) => candidate.id === runId);
    if (run === undefined) {
      return yield* new ProviderTurnStartError({ runId, cause: `Run ${runId} was not found.` });
    }
    if (run.status !== "starting") {
      return undefined;
    }
    captureStartingRun(run);
    const rootNode = projection.nodes.find((candidate) => candidate.id === run.rootNodeId);
    const attempt = projection.attempts.find((candidate) => candidate.id === run.activeAttemptId);
    const providerThread = projection.providerThreads.find(
      (candidate) => candidate.id === run.providerThreadId,
    );
    const message = projection.messages.find((candidate) => candidate.id === run.userMessageId);
    const checkpointScope = projection.checkpointScopes.find(
      (candidate) => candidate.id === rootNode?.checkpointScopeId,
    );
    const handoffs = pendingHandoffsForRun(projection, run);
    if (
      rootNode === undefined ||
      attempt === undefined ||
      providerThread === undefined ||
      providerThread.providerSessionId === null ||
      message === undefined ||
      checkpointScope === undefined
    ) {
      return yield* new ProviderTurnStartError({
        runId,
        cause: `Run ${runId} is missing its execution projection state.`,
      });
    }
    const manualResume =
      run.manualContinuationOfRunId !== undefined && attempt.reason !== "steering_restart";
    const resumeSource = manualResume
      ? unsentManualContinuationSource(run, projection)
      : undefined;
    const unsentResumeMessage =
      resumeSource !== undefined
        ? projection.messages.find((source) => source.id === resumeSource.userMessageId)
        : undefined;
    const providerMessage = unsentResumeMessage ?? message;
    const providerSessionId = providerThread.providerSessionId;
    return {
      input,
      projection,
      run,
      rootNode,
      attempt,
      providerThread,
      providerSessionId,
      message,
      checkpointScope,
      handoffs,
      manualResume,
      unsentResumeMessage,
      providerMessage,
    } satisfies StartingRun;
  });
};
