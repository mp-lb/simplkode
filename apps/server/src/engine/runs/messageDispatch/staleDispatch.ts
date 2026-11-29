import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { ThreadProjection } from "@mp-lb/simplcode-contracts";
import {
  latestExecutedRun,
  latestRootProviderFailure,
  runRanAfter,
  usageLimitBlockedRun,
} from "@mp-lb/simplcode-shared/engineThreadError";
import { isActiveRun } from "../../commands/CommandPolicy.ts";
import {
  cancelledBeforeStart,
  continuationFailedBeforePrompt,
  isRestartContinuationSource,
} from "../../recovery/RestartBackgroundNote.ts";
import { threadShellFromProjection } from "../../storage/projections/ProjectionStore.ts";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { QueuedRunStart } from "../queuedRunStart.ts";
import type { DispatchRefs, MessageDispatchCommand } from "./types.ts";

/**
 * Spots a message that no longer applies: a stale steer follow-up, question wake or continuation,
 * or an idle compaction on a thread that got busy. Each is accepted without changing any work.
 */
export const makeStaleDispatch = (ctx: OrchestratorContext & QueuedRunStart) => {
  const { emit, isStaleQuestionWake, stopReachedRun } = ctx;

  // Preserve the current row so stale automatic deliveries receive an
  // accepted receipt without changing work or repeatedly retrying.
  const keepThreadUnchanged = Effect.fnUntraced(function* (
    { command, events }: DispatchRefs,
    projection: ThreadProjection,
    occurredAt?: DateTime.Utc,
  ) {
    yield* emit(
      events,
      command,
    )({
      type: "thread.metadata-updated",
      threadId: command.threadId,
      occurredAt: occurredAt ?? (yield* DateTime.now),
      payload: projection.thread,
    });
  });

  const isStaleSteerFollowUp = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
  ) {
    if (command.steerFollowUpOfRunId === undefined) return false;
    const source = projection.runs.find((run) => run.id === command.steerFollowUpOfRunId);
    return (
      source === undefined ||
      command.dispatchMode.type !== "queue_after_active" ||
      !projection.messages.some(
        (message) => message.id === command.messageId && message.runId === source.id,
      ) ||
      projection.thread.archivedAt !== null ||
      projection.thread.deletedAt !== null ||
      (yield* stopReachedRun(command, command.threadId, source.id))
    );
  });

  /** A steer follow-up or a question wake that no longer applies. */
  const skipStaleWake = Effect.fnUntraced(function* (
    refs: DispatchRefs,
    projection: ThreadProjection,
  ) {
    const { command } = refs;
    if (yield* isStaleSteerFollowUp(command, projection)) {
      yield* keepThreadUnchanged(refs, projection);
      return true;
    }
    if (yield* isStaleQuestionWake(projection, command.messageId, command.notification)) {
      yield* keepThreadUnchanged(refs, projection);
      return true;
    }
    return false;
  });

  const ensureManualContinuationResumable = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
  ) {
    if (command.manualContinuationOfRunId === undefined) return;
    const source = projection.runs.find((run) => run.id === command.manualContinuationOfRunId);
    const limited = latestRootProviderFailure(source ?? null, projection.turnItems);
    if (
      command.dispatchMode.type !== "start_immediately" ||
      source === undefined ||
      (source.status !== "interrupted" &&
        !(source.status === "failed" && limited?.class === "usage_limit")) ||
      latestExecutedRun(projection.runs)?.id !== source.id ||
      projection.thread.archivedAt !== null ||
      projection.thread.deletedAt !== null ||
      projection.runtimeRequests.some((request) => request.status === "pending")
    ) {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause: "This thread can no longer be resumed from that run.",
      });
    }
  });

  const skipStaleUsageLimitContinuation = Effect.fnUntraced(function* (
    refs: DispatchRefs,
    projection: ThreadProjection,
  ) {
    const { command } = refs;
    if (command.usageLimitContinuationOfRunId === undefined) return false;
    const run = usageLimitBlockedRun(projection.runs, projection.turnItems, null);
    const failure = latestRootProviderFailure(run, projection.turnItems);
    const recovery = projection.thread.limitRecovery;
    const now = yield* DateTime.now;
    if (
      run?.id !== command.usageLimitContinuationOfRunId ||
      failure?.class !== "usage_limit" ||
      threadShellFromProjection(projection).lastErrorClass !== "usage_limit" ||
      !recovery?.autoResume ||
      recovery.requestId !== command.usageLimitRecoveryRequestId ||
      recovery.runId !== run.id ||
      recovery.resetAt !== failure.resetAt ||
      Date.parse(recovery.resetAt) > DateTime.toEpochMillis(now) ||
      projection.thread.archivedAt !== null ||
      projection.thread.deletedAt !== null ||
      projection.thread.providerInstanceId !== run.providerInstanceId ||
      projection.runtimeRequests.some((request) => request.status === "pending")
    ) {
      yield* keepThreadUnchanged(refs, projection, now);
      return true;
    }
    return false;
  });

  const isStaleRestartContinuation = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
  ) {
    if (command.restartContinuationOfRunId === undefined) return false;
    const source = projection.runs.find((run) => run.id === command.restartContinuationOfRunId);
    return (
      !source ||
      !(
        isRestartContinuationSource(source, projection.providerTurns) ||
        continuationFailedBeforePrompt(source, projection.providerTurns)
      ) ||
      projection.thread.archivedAt !== null ||
      projection.thread.deletedAt !== null ||
      projection.thread.providerInstanceId !== source.providerInstanceId ||
      projection.runs.some(
        (run) =>
          run.id !== source.id &&
          run.status !== "queued" &&
          !cancelledBeforeStart(run) &&
          runRanAfter(run, source),
      ) ||
      (yield* stopReachedRun(command, command.threadId, source.id))
    );
  });

  // The service checked idleness before this command; a run or a delegated result that landed
  // since makes the thread busy, and that turn refreshes the cache anyway.
  const busyForIdleCompaction = (command: MessageDispatchCommand, projection: ThreadProjection) =>
    command.idleCompaction === "beforeCacheExpires" &&
    projection.runs.some(
      (run) =>
        run.status === "queued" ||
        isActiveRun(run) ||
        (run.delegatedCompletion?.disposition === "open" &&
          run.delegatedCompletion.delivery !== null &&
          !projection.messages.some(
            (message) => message.id === run.delegatedCompletion?.delivery?.messageId,
          )),
    );

  /**
   * A manual, usage-limit or restart continuation that no longer applies, or an idle compaction
   * on a busy thread. A manual continuation that can't resume fails the command.
   */
  const skipStaleContinuation = Effect.fnUntraced(function* (
    refs: DispatchRefs,
    projection: ThreadProjection,
  ) {
    const { command } = refs;
    yield* ensureManualContinuationResumable(command, projection);
    if (yield* skipStaleUsageLimitContinuation(refs, projection)) return true;
    if (yield* isStaleRestartContinuation(command, projection)) {
      yield* keepThreadUnchanged(refs, projection);
      return true;
    }
    if (busyForIdleCompaction(command, projection)) {
      yield* keepThreadUnchanged(refs, projection);
      return true;
    }
    return false;
  });

  return { skipStaleWake, skipStaleContinuation };
};
