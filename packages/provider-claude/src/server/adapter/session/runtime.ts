import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { OrchestrationV2ProviderThread } from "@mp-lb/simplcode-contracts";
import { compileClaudeModelSelection } from "../../claudeModelOptions.ts";
import {
  isProviderAdapterRollbackThreadError,
  isProviderAdapterRuntimeRequestResponseError,
} from "../errors.ts";
import { canApplyClaudeSelectionLive } from "../queryOptions.ts";
import { CLAUDE_PROVIDER } from "../constants.ts";
import { getNativeThreadId, makeProviderThread, normalizeClaudeSessionTitle } from "../threads.ts";
import { resolveClaudeRollbackResumeSessionAt } from "../rollback.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionEvents } from "./events.ts";
import type { ClaudeSessionBackgroundTasks } from "./backgroundTasks.ts";
import type { ClaudeSessionTranscripts } from "./transcripts.ts";
import type { ClaudeSessionStop } from "./stop.ts";
import type { ClaudeSessionRoster } from "./roster.ts";
import type { ClaudeSessionQuery } from "./query.ts";
import type { ClaudeSessionStartTurn } from "./startTurn.ts";
import type { ClaudeSessionSteer } from "./steer.ts";

/** The session runtime the engine drives. */
export const makeClaudeSessionRuntime = Effect.fnUntraced(function* (
  ctx: ClaudeSessionInput
    & ClaudeSessionState
    & ClaudeSessionEvents
    & ClaudeSessionBackgroundTasks
    & ClaudeSessionTranscripts
    & ClaudeSessionStop
    & ClaudeSessionRoster
    & ClaudeSessionQuery
    & ClaudeSessionStartTurn
    & ClaudeSessionSteer,
) {
  const {
    activeTurn,
    adapterOptions,
    addTaskIdsToNativeThreadSet,
    appliedSessionTitles,
    applySelectionLive,
    applySessionTitle,
    awaitedBackgroundTasksByNativeThread,
    claudeContextWindow,
    claudeTranscriptState,
    clearTaskIdFromNativeThreadSet,
    closeLiveQueryForNativeThread,
    closeSession,
    emitRosterUpdate,
    events,
    heldTurnNotificationsByNativeThread,
    idAllocator,
    input,
    interruptTurn,
    liveProcessRunsBackgroundWork,
    missingNativeThreads,
    openedNativeThreads,
    pendingBackgroundTasksByNativeThread,
    pendingRuntimeRequests,
    queryContext,
    queryRunner,
    rememberProviderThread,
    rosterForNativeThread,
    routedCatalogFor,
    scheduledWakeupsByNativeThread,
    sdkMessageLock,
    session,
    sessionSubagentsByTaskId,
    startTurn,
    steerTurn,
    subagentStopOutcomes,
    wakeBuffers,
    workflowStopRequestedAt,
  } = ctx;
  yield* Effect.addFinalizer(() => closeSession());
  const runtime: ProviderAdapter.ProviderAdapterV2SessionRuntime = {
    instanceId: adapterOptions.instanceId,
    driver: CLAUDE_PROVIDER,
    providerSessionId: input.providerSessionId,
    providerSession: session,
    getModelContextWindow: (selection) => claudeContextWindow(selection) ?? undefined,
    events: Stream.fromEffectRepeat(Queue.take(events)),
    backgroundTasksEndWithProcess: true,
    hasPendingBackgroundWork: Effect.gen(function* () {
      // A wakeup can be up to an hour out, past the idle timeout, and dies with the process.
      if (
        scheduledWakeupsByNativeThread.size > 0 ||
        heldTurnNotificationsByNativeThread.size > 0
      ) {
        return true;
      }
      for (const roster of (yield* Ref.get(pendingBackgroundTasksByNativeThread)).values()) {
        if (roster.size > 0) {
          return true;
        }
      }
      for (const subagent of (yield* Ref.get(sessionSubagentsByTaskId)).values()) {
        if (subagent.task.status === "running") {
          return true;
        }
      }
      const buffers = yield* Ref.get(wakeBuffers);
      for (const entry of buffers.values()) {
        if (
          entry.messages.some(
            (message) =>
              message.type === "user" ||
              message.type === "assistant" ||
              message.type === "result",
          )
        ) {
          return true;
        }
      }
      return false;
    }),
    // Untraced: the run's event stream calls this once per provider event.
    hasPendingBackgroundWorkForThread: Effect.fnUntraced(function* (providerThread, options) {
      const nativeThreadId = providerThread.nativeThreadRef?.nativeId;
      if (nativeThreadId === undefined || nativeThreadId === null) {
        return false;
      }
      if (options?.includeSubagents) {
        const live = yield* Ref.get(queryContext);
        if (
          live?.nativeThreadId === nativeThreadId &&
          !live.stopping &&
          (yield* liveProcessRunsBackgroundWork(live))
        )
          return true;
      }
      if (heldTurnNotificationsByNativeThread.has(nativeThreadId)) return true;
      return (
        rosterForNativeThread(
          yield* Ref.get(pendingBackgroundTasksByNativeThread),
          nativeThreadId,
        ).size > 0
      );
    }),
    ensureThread: Effect.fn("ClaudeAdapterV2.ensureThread")(
      function* (threadInput: ProviderAdapter.ProviderAdapterV2EnsureThreadInput) {
        const createdAt = yield* DateTime.now;
        const nativeThreadId = yield* queryRunner.allocateSessionId;
        if (threadInput.title !== undefined) {
          appliedSessionTitles.set(nativeThreadId, threadInput.title);
        }
        const providerThread = makeProviderThread({
          idAllocator,
          providerInstanceId: adapterOptions.instanceId,
          appThreadId: threadInput.threadId,
          providerSessionId: input.providerSessionId,
          nativeThreadId,
          ...(threadInput.title !== undefined
            ? { nativeMetadata: { title: normalizeClaudeSessionTitle(threadInput.title) } }
            : {}),
          now: createdAt,
        });
        yield* rememberProviderThread(providerThread);
        return providerThread;
      },
      (effect, threadInput) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterEnsureThreadError({
                driver: CLAUDE_PROVIDER,
                threadId: threadInput.threadId,
                cause,
              }),
          ),
        ),
    ),
    resumeThread: Effect.fn("ClaudeAdapterV2.resumeThread")(
      function* (threadInput: {
        readonly providerThread: OrchestrationV2ProviderThread;
      }) {
        const nativeThreadId = threadInput.providerThread.nativeThreadRef?.nativeId;
        if (nativeThreadId !== undefined && nativeThreadId !== null) {
          const recordedTitle = threadInput.providerThread.nativeMetadata?.title;
          if (recordedTitle !== undefined && recordedTitle !== null) {
            appliedSessionTitles.set(nativeThreadId, recordedTitle);
          }
        }
        if (
          nativeThreadId !== undefined &&
          nativeThreadId !== null &&
          // A live process holds the conversation even before saving it.
          (yield* Ref.get(queryContext))?.nativeThreadId !== nativeThreadId
        ) {
          if (missingNativeThreads.has(nativeThreadId)) {
            return yield* new ProviderAdapter.ProviderAdapterProtocolError({
              driver: CLAUDE_PROVIDER,
              detail: `Claude Code has no conversation ${nativeThreadId} to resume.`,
            });
          }
          // An unreadable transcript leaves the resume to the CLI.
          const transcript = yield* claudeTranscriptState(nativeThreadId).pipe(
            Effect.orElseSucceed(() => "missing" as const),
          );
          if (transcript === "empty") {
            return yield* new ProviderAdapter.ProviderAdapterProtocolError({
              driver: CLAUDE_PROVIDER,
              detail: `Claude session ${nativeThreadId} has no conversation to resume.`,
            });
          }
          // A session imported from the terminal has history but no T3
          // provider turns; opening it with sessionId fails "already in use".
          if (transcript === "conversation") {
            yield* Ref.update(openedNativeThreads, (current) =>
              current.has(nativeThreadId) ? current : new Set(current).add(nativeThreadId),
            );
          }
        }
        const updatedAt = yield* DateTime.now;
        const appliedTitle =
          nativeThreadId !== undefined && nativeThreadId !== null
            ? appliedSessionTitles.get(nativeThreadId)
            : undefined;
        const providerThread: OrchestrationV2ProviderThread = {
          ...threadInput.providerThread,
          providerSessionId: input.providerSessionId,
          status: "idle" as const,
          ...(appliedTitle !== undefined
            ? {
                nativeMetadata: {
                  ...threadInput.providerThread.nativeMetadata,
                  title: normalizeClaudeSessionTitle(appliedTitle),
                },
              }
            : {}),
          updatedAt,
        };
        yield* rememberProviderThread(providerThread);
        return providerThread;
      },
      (effect, threadInput) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterResumeThreadError({
                driver: CLAUDE_PROVIDER,
                providerSessionId: input.providerSessionId,
                providerThreadId: threadInput.providerThread.id,
                cause,
              }),
          ),
        ),
    ),
    resumeTurn: (input) => startTurn(ProviderAdapter.resumeTurnInput(input)),
    startTurn,
    compactThread: (turnInput) =>
      startTurn({
        ...turnInput,
        message: { ...turnInput.message, text: "/compact" },
      }),
    steerTurn,
    applyModelSelection: Effect.fn("ClaudeAdapterV2.applyModelSelection")(function* ({
      providerThread,
      modelSelection,
    }) {
      const live = yield* Ref.get(queryContext);
      if (
        live === null ||
        live.stopping ||
        live.nativeThreadId !== providerThread.nativeThreadRef?.nativeId
      ) {
        return;
      }
      const selection = compileClaudeModelSelection(
        modelSelection,
        yield* routedCatalogFor(live),
      );
      // A model change still waits for the next turn, which checks it against the turn's permission mode.
      if (
        live.selection.queryIdentity === selection.queryIdentity ||
        live.selection.apiModelId !== selection.apiModelId ||
        !canApplyClaudeSelectionLive(live.selection, selection)
      ) {
        return;
      }
      // A failed update clears the live identity, so the next turn applies the selection again.
      yield* applySelectionLive(live, selection).pipe(
        Effect.catch((cause) =>
          Effect.logWarning("orchestration-v2.claude-live-selection-failed", { cause }),
        ),
      );
    }),
    applyThreadTitle: Effect.fn("ClaudeAdapterV2.applyThreadTitle")(function* ({
      providerThread,
      title,
    }) {
      const live = yield* Ref.get(queryContext);
      if (
        live === null ||
        live.stopping ||
        live.nativeThreadId !== providerThread.nativeThreadRef?.nativeId
      ) {
        return;
      }
      yield* applySessionTitle(live.query, live.nativeThreadId, title);
    }),
    stopTask: Effect.fn("ClaudeAdapterV2.stopTask")(function* ({ providerThread, taskId }) {
      const liveQuery = yield* Ref.get(queryContext);
      const task = (yield* Ref.get(sessionSubagentsByTaskId)).get(taskId);
      if (
        liveQuery === null ||
        liveQuery.stopping ||
        liveQuery.nativeThreadId !== providerThread.nativeThreadRef?.nativeId ||
        task === undefined ||
        task.task.threadId !== providerThread.appThreadId ||
        task.task.workflow === undefined ||
        task.task.status !== "running" ||
        liveQuery.subagentsFromEarlierProcesses.has(task)
      ) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver: CLAUDE_PROVIDER,
          detail: "No running workflow task belongs to this provider thread",
        });
      }
      workflowStopRequestedAt.set(taskId, DateTime.toEpochMillis(yield* DateTime.now));
      yield* liveQuery.query.stopTask(taskId).pipe(
        Effect.mapError(
          (cause) =>
            new ProviderAdapter.ProviderAdapterProtocolError({
              driver: CLAUDE_PROVIDER,
              detail: "Workflow stop request failed",
              cause,
            }),
        ),
        Effect.onError(() => Effect.sync(() => workflowStopRequestedAt.delete(taskId))),
      );
    }),
    awaitBackgroundTasks: Effect.fn("ClaudeAdapterV2.awaitBackgroundTasks")(
      function* ({ providerThread, taskIds, awaited }) {
        const nativeThreadId = providerThread.nativeThreadRef?.nativeId;
        if (nativeThreadId == null) return { matched: [] };
        const roster = rosterForNativeThread(
          yield* Ref.get(pendingBackgroundTasksByNativeThread),
          nativeThreadId,
        );
        const matched = [...new Set(taskIds)].filter((taskId) => roster.has(taskId));
        if (matched.length === 0) return { matched };
        if (awaited) {
          yield* addTaskIdsToNativeThreadSet(
            awaitedBackgroundTasksByNativeThread,
            nativeThreadId,
            matched,
          );
        } else {
          for (const taskId of matched) {
            yield* clearTaskIdFromNativeThreadSet(
              awaitedBackgroundTasksByNativeThread,
              nativeThreadId,
              taskId,
            );
          }
        }
        const active = yield* Ref.get(activeTurn);
        yield* emitRosterUpdate(
          nativeThreadId,
          active?.nativeThreadId === nativeThreadId ? active : null,
        );
        return { matched };
      },
      (effect) => sdkMessageLock.withPermits(1)(effect),
    ),
    interruptTurn,
    stopSubagent: Effect.fn("ClaudeAdapterV2.stopSubagent")(function* (input) {
      const existing = yield* Ref.get(queryContext);
      const nativeThreadId = input.providerThread.nativeThreadRef?.nativeId;
      const subagent = (yield* Ref.get(sessionSubagentsByTaskId)).get(input.nativeTaskId);
      if (subagent?.task.threadId !== input.providerThread.appThreadId) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver: CLAUDE_PROVIDER,
          detail: "Claude subagent has no known owning task to confirm its outcome.",
        });
      }
      if (
        input.requestedAt !== undefined &&
        subagent.task.startedAt !== null &&
        DateTime.toEpochMillis(subagent.task.startedAt) >
          DateTime.toEpochMillis(input.requestedAt)
      )
        return;
      const confirmed = subagent.confirmedOutcome;
      if (confirmed !== undefined) return confirmed;
      if (
        existing === null ||
        existing.nativeThreadId !== nativeThreadId ||
        existing.subagentsFromEarlierProcesses.has(subagent)
      ) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver: CLAUDE_PROVIDER,
          detail: "Claude subagent has no live owning query with task stopping support.",
        });
      }
      const outcome =
        subagentStopOutcomes.get(input.nativeTaskId) ??
        (yield* Deferred.make<ProviderAdapter.ProviderAdapterV2SubagentOutcome>());
      subagentStopOutcomes.set(input.nativeTaskId, outcome);
      const recorded = (yield* Ref.get(sessionSubagentsByTaskId)).get(input.nativeTaskId);
      if (
        recorded?.task.startedAt === subagent.task.startedAt &&
        recorded.confirmedOutcome !== undefined
      ) {
        if (subagentStopOutcomes.get(input.nativeTaskId) === outcome)
          subagentStopOutcomes.delete(input.nativeTaskId);
        return recorded.confirmedOutcome;
      }
      const confirmedOutcome = yield* existing.query.stopTask(input.nativeTaskId).pipe(
        Effect.andThen(Deferred.await(outcome)),
        Effect.timeout("2 seconds"),
        Effect.mapError(
          (cause) =>
            new ProviderAdapter.ProviderAdapterProtocolError({
              driver: CLAUDE_PROVIDER,
              detail: "Claude subagent Stop was not confirmed by a native outcome.",
              cause,
            }),
        ),
        Effect.ensuring(
          Effect.sync(() => {
            if (subagentStopOutcomes.get(input.nativeTaskId) === outcome)
              subagentStopOutcomes.delete(input.nativeTaskId);
          }),
        ),
      );
      const current = (yield* Ref.get(sessionSubagentsByTaskId)).get(input.nativeTaskId);
      return current?.task.startedAt === subagent.task.startedAt
        ? confirmedOutcome
        : undefined;
    }),
    respondToRuntimeRequest: Effect.fn("ClaudeAdapterV2.respondToRuntimeRequest")(
      function* (requestInput) {
        const pending = (yield* Ref.get(pendingRuntimeRequests)).get(
          String(requestInput.requestId),
        );
        if (pending === undefined) {
          return yield* new ProviderAdapter.ProviderAdapterRuntimeRequestResponseError({
            driver: CLAUDE_PROVIDER,
            requestId: requestInput.requestId,
            cause: new ProviderAdapter.ProviderAdapterProtocolError({
              driver: CLAUDE_PROVIDER,
              detail: `No pending Claude runtime request ${requestInput.requestId}.`,
            }),
          });
        }
        if (pending.type === "user_input") {
          yield* Deferred.succeed(pending.answers, requestInput.answers ?? {});
          return;
        }
        if (requestInput.decision === undefined) {
          return yield* new ProviderAdapter.ProviderAdapterRuntimeRequestResponseError({
            driver: CLAUDE_PROVIDER,
            requestId: requestInput.requestId,
            cause: new ProviderAdapter.ProviderAdapterProtocolError({
              driver: CLAUDE_PROVIDER,
              detail: `Claude ${pending.requestKind} request ${requestInput.requestId} requires an approval decision.`,
            }),
          });
        }
        yield* Deferred.succeed(pending.decision, {
          decision: requestInput.decision,
          ...(requestInput.feedback === undefined ? {} : { feedback: requestInput.feedback }),
        });
      },
      (effect, requestInput) =>
        effect.pipe(
          Effect.mapError((cause) =>
            isProviderAdapterRuntimeRequestResponseError(cause)
              ? cause
              : new ProviderAdapter.ProviderAdapterRuntimeRequestResponseError({
                  driver: CLAUDE_PROVIDER,
                  requestId: requestInput.requestId,
                  cause,
                }),
          ),
        ),
    ),
    rollbackThread: Effect.fn("ClaudeAdapterV2.rollbackThread")(
      function* (rollbackInput) {
        const currentTurn = yield* Ref.get(activeTurn);
        if (currentTurn !== null) {
          return yield* new ProviderAdapter.ProviderAdapterProtocolError({
            driver: CLAUDE_PROVIDER,
            detail: `Cannot roll back Claude provider thread ${rollbackInput.providerThread.id} while provider turn ${currentTurn.providerTurnId} is active.`,
          });
        }

        const nativeThreadId = yield* getNativeThreadId(rollbackInput.providerThread);
        yield* closeLiveQueryForNativeThread(nativeThreadId);
        const now = yield* DateTime.now;
        const resumeSessionAt = yield* resolveClaudeRollbackResumeSessionAt(rollbackInput);

        if (rollbackInput.target.type === "thread_start" && resumeSessionAt === null) {
          const resetNativeThreadId = yield* queryRunner.allocateSessionId;
          return {
            providerThread: {
              ...makeProviderThread({
                idAllocator,
                providerInstanceId: adapterOptions.instanceId,
                appThreadId: rollbackInput.providerThread.appThreadId,
                ...(rollbackInput.providerThread.ownerNodeId === null
                  ? {}
                  : { ownerNodeId: rollbackInput.providerThread.ownerNodeId }),
                providerSessionId: input.providerSessionId,
                nativeThreadId: resetNativeThreadId,
                now,
              }),
              handoffIds: rollbackInput.providerThread.handoffIds,
            },
            messages: [],
            runtimeRequests: [],
          };
        }

        return {
          providerThread: {
            ...rollbackInput.providerThread,
            providerSessionId: input.providerSessionId,
            nativeConversationHeadRef:
              resumeSessionAt === null
                ? null
                : {
                    driver: CLAUDE_PROVIDER,
                    nativeId: resumeSessionAt,
                    strength: "weak" as const,
                  },
            status: "idle" as const,
            lastRunOrdinal: rollbackInput.target.appRunOrdinal,
            updatedAt: now,
          },
          messages: [],
          runtimeRequests: [],
        };
      },
      (effect, rollbackInput) =>
        effect.pipe(
          Effect.mapError((cause) =>
            isProviderAdapterRollbackThreadError(cause)
              ? cause
              : new ProviderAdapter.ProviderAdapterRollbackThreadError({
                  driver: CLAUDE_PROVIDER,
                  providerThreadId: rollbackInput.providerThread.id,
                  cause,
                }),
          ),
        ),
    ),
  };
  return { runtime };
});

export type ClaudeSessionRuntime = Effect.Success<ReturnType<typeof makeClaudeSessionRuntime>>;
