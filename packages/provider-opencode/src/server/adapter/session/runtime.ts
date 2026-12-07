import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ProviderTurn } from "@mp-lb/simplkode-contracts";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import {
  providerMessageTextWithAttachmentPaths,
} from "@mp-lb/simplkode-provider-core/server/attachmentPrompt";
import { OPENCODE_PROVIDER, OPENCODE_STOP_CONFIRM_TIMEOUT_MS } from "../constants.ts";
import type { ActiveOpenCodeTurn } from "../sessionState.ts";
import { isOpenCodePromptRejected, protocolError, unwrapData } from "../errors.ts";
import {
  makeProviderThread,
  nativeThreadId,
  openCodeBoundaryAfterProviderTurn,
  providerRef,
} from "../threads.ts";
import { makeOpenCodeTurnTokenUsageAccumulator } from "../tokenUsage.ts";
import { dateTimeFromEpoch } from "../fields.ts";
import { openCodePermissionRules } from "../permissions.ts";
import {
  advanceOpenCodePromptAdmission,
  cancelOpenCodePromptAdmission,
} from "../promptAdmission.ts";
import { makeOpenCodeMessageId } from "../messageIds.ts";
import type { OpenCodeSessionInput } from "../adapterContext.ts";
import type { OpenCodeSessionConnection } from "./connection.ts";
import type { OpenCodeSessionState } from "./state.ts";
import type { OpenCodeSessionEvents } from "./events.ts";
import type { OpenCodeSessionSubagents } from "./subagents.ts";
import type { OpenCodeSessionAbort } from "./abort.ts";
import type { OpenCodeSessionTurnItems } from "./turnItems.ts";
import type { OpenCodeSessionTurns } from "./turns.ts";
import type { OpenCodeSessionAdmission } from "./admission.ts";
import type { OpenCodeSessionWakes } from "./wakes.ts";
import type { OpenCodeSessionEventRouting } from "./eventRouting.ts";
import type { OpenCodeSessionThreads } from "./threads.ts";
import type { OpenCodeSessionStartTurn } from "./startTurn.ts";

/** The session runtime the engine drives. */
export const makeOpenCodeSessionRuntime = (
  ctx: OpenCodeSessionInput
    & OpenCodeSessionConnection
    & OpenCodeSessionState
    & OpenCodeSessionEvents
    & OpenCodeSessionSubagents
    & OpenCodeSessionAbort
    & OpenCodeSessionTurnItems
    & OpenCodeSessionTurns
    & OpenCodeSessionAdmission
    & OpenCodeSessionWakes
    & OpenCodeSessionEventRouting
    & OpenCodeSessionThreads
    & OpenCodeSessionStartTurn,
) => {
  const {
    abortDescendants,
    abortRootSession,
    acceptEvent,
    applyPermissionRules,
    busySessionIds,
    cancelWake,
    cleanupSessionWork,
    client,
    closingCell,
    commandControllers,
    cwd,
    emitCompactionItem,
    emitProviderTurn,
    eventPermit,
    events,
    finalizeTurn,
    host,
    idAllocator,
    input,
    interruptLaunchedSubagents,
    messageIdClock,
    nativeStreamFailureCell,
    options,
    pendingRequests,
    promptAdmissionIsCurrent,
    readSnapshot,
    reconcilePromptAdmission,
    registerThread,
    resolvePromptParts,
    routeEvent,
    sdkCall,
    sessionEntityCell,
    stopWake,
    submitPrompt,
    threads,
    turnIsLive,
    turnPromptOptions,
    updateProviderSession,
    updateProviderThread,
  } = ctx;
  const runtimeSession: ProviderAdapter.ProviderAdapterSessionRuntime = {
    instanceId: options.instanceId,
    driver: OPENCODE_PROVIDER,
    providerSessionId: input.providerSessionId,
    providerSession: sessionEntityCell.value,
    events: Stream.fromEffectRepeat(Queue.take(events)),
    hasPendingBackgroundWork: Effect.sync(
      () =>
        busySessionIds.size > 0 ||
        Array.from(threads.values()).some((state) => state.wake?.offered === true),
    ),
    ensureThread: Effect.fn("OpencodeAdapter.ensureThread")(
      function* (threadInput) {
        if (threadInput.existingProviderThread?.nativeThreadRef != null) {
          return yield* runtimeSession.resumeThread({
            providerThread: threadInput.existingProviderThread,
          });
        }
        const permission = openCodePermissionRules(threadInput.runtimePolicy);
        // OpenCode generates a title only when session.create leaves it unset.
        const response = yield* sdkCall("session.create", { permission }, () =>
          client.session.create({ permission }),
        );
        const nativeSession = unwrapData("session.create", response);
        const createdAt = yield* DateTime.now;
        const created = makeProviderThread({
          idAllocator,
          providerInstanceId: options.instanceId,
          providerSessionId: input.providerSessionId,
          appThreadId: threadInput.threadId,
          nativeSession,
          now: createdAt,
        });
        const existing = threadInput.existingProviderThread;
        const providerThread =
          existing === undefined
            ? created
            : {
                ...existing,
                providerSessionId: input.providerSessionId,
                nativeThreadRef: created.nativeThreadRef,
                nativeConversationHeadRef: created.nativeConversationHeadRef,
                status: created.status,
                updatedAt: created.updatedAt,
              };
        registerThread(nativeSession, providerThread, null).permission = permission;
        return providerThread;
      },
      (effect, threadInput) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterEnsureThreadError({
                driver: OPENCODE_PROVIDER,
                threadId: threadInput.threadId,
                cause,
              }),
          ),
        ),
    ),
    resumeThread: Effect.fn("OpencodeAdapter.resumeThread")(
      function* (threadInput) {
        const sessionId = nativeThreadId(threadInput.providerThread);
        const response = yield* sdkCall("session.get", { sessionID: sessionId }, () =>
          client.session.get({ sessionID: sessionId }),
        );
        const nativeSession = unwrapData("session.get", response);
        // OpenCode 1.x runs a session, and publishes its events, in the directory it lives
        // in, so a session left behind by a worktree handoff must follow this client.
        if (nativeSession.directory !== cwd) {
          const paths = yield* sdkCall("path.get", {}, () => client.path.get());
          const directory = unwrapData("path.get", paths).directory;
          if (nativeSession.directory !== directory) {
            const body = { sessionID: sessionId, destination: { directory } };
            // SDK 1.15 has no binding for this route (later ones: experimental.controlPlane.moveSession).
            yield* sdkCall("session.move", body, () =>
              client["client"].post({
                url: "/experimental/control-plane/move-session",
                body,
              }),
            );
          }
        }
        const resumedAt = yield* DateTime.now;
        const providerThread = {
          ...threadInput.providerThread,
          providerSessionId: input.providerSessionId,
          status: "idle" as const,
          updatedAt: dateTimeFromEpoch(nativeSession.time.updated, resumedAt),
        };
        const state = registerThread(nativeSession, providerThread, null);
        if (threadInput.runtimePolicy !== undefined) {
          yield* applyPermissionRules(state, threadInput.runtimePolicy);
        }
        return providerThread;
      },
      (effect, threadInput) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterResumeThreadError({
                driver: OPENCODE_PROVIDER,
                providerSessionId: input.providerSessionId,
                providerThreadId: threadInput.providerThread.id,
                cause,
              }),
          ),
        ),
    ),
    compactThread: (turnInput) =>
      runtimeSession.startTurn({
        ...turnInput,
        message: { ...turnInput.message, text: "/compact" },
      }),
    resumeTurn: (input) => runtimeSession.startTurn(ProviderAdapter.resumeTurnInput(input)),
    startTurn: Effect.fn("OpencodeAdapter.startTurn")(
      function* (turnInput) {
        if (closingCell.value || nativeStreamFailureCell.value !== null) {
          return yield* protocolError(
            "OpenCode event stream has ended; reconnect the provider session before starting another turn.",
          );
        }
        const sessionId = nativeThreadId(turnInput.providerThread);
        const state = threads.get(sessionId);
        if (state === undefined) {
          return yield* protocolError(`OpenCode session ${sessionId} is not registered`);
        }
        if (state.activeTurn !== null) {
          return yield* new ProviderAdapter.ProviderAdapterProtocolError({
            driver: OPENCODE_PROVIDER,
            detail: `OpenCode provider thread ${turnInput.providerThread.id} already has an active turn`,
            reason: "previous_turn_active",
          });
        }
        const continuation =
          turnInput.message.createdBy === "agent" &&
          turnInput.message.creationSource === "provider";
        const parsedModel = OpenCodeRuntime.parseOpenCodeModelSlug(
          turnInput.modelSelection.model,
        );
        if (parsedModel === null) {
          return yield* protocolError(
            `OpenCode model '${turnInput.modelSelection.model}' must use provider/model format`,
          );
        }
        yield* applyPermissionRules(state, turnInput.runtimePolicy);
        // A continuation admits a wake OpenCode is already running, so it sends no prompt.
        const isCompaction =
          !continuation &&
          turnInput.message.text.trim() === "/compact" &&
          turnInput.message.attachments.length === 0;
        const parts =
          isCompaction || continuation ? [] : yield* resolvePromptParts(turnInput);
        const startedAt = yield* DateTime.now;
        const syntheticNativeTurnId = `${sessionId}:attempt:${turnInput.attemptId}`;
        const providerTurnId = idAllocator.derive.providerTurn({
          driver: OPENCODE_PROVIDER,
          nativeTurnId: syntheticNativeTurnId,
        });
        const providerTurn: ProviderTurn = {
          id: providerTurnId,
          providerThreadId: turnInput.providerThread.id,
          nodeId: turnInput.rootNodeId,
          runAttemptId: turnInput.attemptId,
          nativeTurnRef: providerRef(syntheticNativeTurnId, "weak"),
          ordinal: turnInput.providerTurnOrdinal,
          status: "running",
          startedAt,
          completedAt: null,
        };
        const admissionMessageId = continuation
          ? null
          : yield* makeOpenCodeMessageId(messageIdClock);
        const turn: ActiveOpenCodeTurn = {
          isRoot: true,
          threadId: turnInput.threadId,
          runId: turnInput.runId,
          rootNodeId: turnInput.rootNodeId,
          appThread: turnInput.appThread,
          modelSelection: turnInput.modelSelection,
          runtimePolicy: turnInput.runtimePolicy,
          providerTurnId,
          providerThreadId: turnInput.providerThread.id,
          runOrdinal: turnInput.runOrdinal,
          startedAt,
          itemOrdinals: new Map(),
          usage: makeOpenCodeTurnTokenUsageAccumulator(),
          parts: new Map(),
          partIdsByMessage: new Map(),
          toolNamesByCallId: new Map(),
          providerTurn,
          nextItemOrdinal: turnInput.providerTurnOrdinal * 100 + 1,
          nativeUserMessageId: null,
          unsentRootPromptId: isCompaction ? null : admissionMessageId,
          admissionMessageId,
          priorWakePromptIds: new Set(),
          priorWakeSettled: null,
          interrupted: false,
          finalized: false,
          contextOverflow: null,
          planId: null,
          admissionGeneration: state.nextAdmissionGeneration++,
          admissionReconciliationGeneration: null,
          admissionPending: !isCompaction && !continuation,
          admissionAccepted: isCompaction || continuation,
          admissionMessageObserved: false,
          idleDuringAdmission: false,
          admissionUncertain: false,
          admissionStatusSequence: 0,
          admissionSettled: Deferred.makeUnsafe<void>(),
          admissionAbortController: continuation
            ? null
            : // @effect-diagnostics-next-line abortControllerInEffect:off - Turn interruption owns prompt admission cancellation.
              new AbortController(),
        };
        if (turn.admissionMessageId !== null)
          turn.usage.promptMessageIds.add(turn.admissionMessageId);
        const admissionSettled = turn.admissionSettled;
        const admissionAbortController = turn.admissionAbortController;
        yield* state.lifecyclePermit.withPermit(
          Effect.gen(function* () {
            const candidate = state.wake;
            if (!continuation && candidate !== null && !candidate.offered) {
              // A noReply prompt saves a user message and never runs; OpenCode queues a
              // prompt behind a loop that did start, so the foreground submits either way.
              const admission = yield* Deferred.await(candidate.admission).pipe(
                Effect.timeoutOption("10 seconds"),
              );
              if (Option.isNone(admission) && state.wake === candidate) state.wake = null;
            }
            yield* eventPermit.withPermit(
              Effect.gen(function* () {
                // Do not yield before turn installation; EOF may otherwise finish scanning before registration.
                if (closingCell.value || nativeStreamFailureCell.value !== null) {
                  return yield* protocolError(
                    "OpenCode event stream has ended; reconnect the provider session before starting another turn.",
                  );
                }
                if (state.activeTurn !== null) {
                  return yield* new ProviderAdapter.ProviderAdapterProtocolError({
                    driver: OPENCODE_PROVIDER,
                    detail: `OpenCode provider thread ${turnInput.providerThread.id} already has an active turn`,
                    reason: "previous_turn_active",
                  });
                }
                const wake = state.wake;
                if (!continuation) turn.priorWakeSettled = wake?.settled ?? null;
                state.wake = null;
                state.appThread = turnInput.appThread;
                state.activeTurn = turn;
                state.providerTurns.set(String(providerTurnId), providerTurn);
                yield* emitProviderTurn(state, turn, "running", null);
                yield* updateProviderThread(state, {
                  status: "active",
                  firstRunOrdinal:
                    state.providerThread.firstRunOrdinal ?? turnInput.runOrdinal,
                  lastRunOrdinal: turnInput.runOrdinal,
                });
                yield* updateProviderSession("running", null);
                if (!continuation) {
                  for (const event of wake?.events ?? []) {
                    if (
                      event.type === "message.updated" &&
                      event.properties.sessionID === sessionId &&
                      event.properties.info.role === "user"
                    ) {
                      turn.priorWakePromptIds.add(event.properties.info.id);
                    }
                  }
                }
                // Work held after this turn settles is a later result; it starts its own wake.
                yield* Effect.forEach(wake?.events ?? [], (event) =>
                  (state.activeTurn === turn
                    ? routeEvent(event, continuation ? undefined : sessionId)
                    : acceptEvent(event)
                  ).pipe(Effect.timeout("10 seconds")),
                ).pipe(
                  Effect.onError(() =>
                    Effect.gen(function* () {
                      if (state.activeTurn !== turn) return;
                      nativeStreamFailureCell.value = makeProviderFailure({
                        message:
                          "OpenCode buffered replay failed; reconnect the provider session.",
                        class: "transport_error",
                      });
                      turn.admissionAbortController?.abort();
                      yield* Deferred.succeed(admissionSettled, undefined);
                      yield* updateProviderSession("error", nativeStreamFailureCell.value.message);
                      yield* cleanupSessionWork(state, abortRootSession(state)).pipe(
                        Effect.ignore({ log: true }),
                      );
                      yield* finalizeTurn(state, turn, "failed", {
                        failure: nativeStreamFailureCell.value,
                        threadDisposition: "broken",
                      });
                    }),
                  ),
                );
                // Stop or a newer turn took the wake first; nothing is left to run.
                if (continuation && wake === null)
                  yield* finalizeTurn(state, turn, "completed");
              }),
            );
          }),
        );
        if (continuation) return;
        if (turn.priorWakeSettled !== null) {
          yield* Deferred.await(turn.priorWakeSettled);
          turn.priorWakeSettled = null;
          if (!turnIsLive(state, turn)) {
            yield* Deferred.succeed(admissionSettled, undefined);
            return;
          }
        }
        if (isCompaction) {
          yield* sdkCall(
            "session.summarize",
            { sessionID: sessionId, ...parsedModel, auto: false },
            (signal) =>
              client.session.summarize(
                { sessionID: sessionId, ...parsedModel, auto: false },
                { signal: AbortSignal.any([signal, admissionAbortController!.signal]) },
              ),
          ).pipe(
            Effect.tap(() =>
              turn.interrupted ||
              turn.finalized ||
              turn.contextOverflow !== null ||
              nativeStreamFailureCell.value !== null
                ? Effect.void
                : emitCompactionItem(state, turn),
            ),
            Effect.tap(() =>
              finalizeTurn(state, turn, turn.interrupted ? "interrupted" : "completed"),
            ),
            Effect.tapError((cause) =>
              finalizeTurn(state, turn, turn.interrupted ? "interrupted" : "failed", {
                failure: makeProviderFailure({ cause, class: "provider_error" }),
              }),
            ),
            Effect.ensuring(Deferred.succeed(admissionSettled, undefined)),
          );
          return;
        }
        yield* submitPrompt(
          state,
          turn,
          {
            sessionID: sessionId,
            messageID: turn.admissionMessageId!,
            model: parsedModel,
            ...turnPromptOptions(turn),
            parts,
          },
          admissionAbortController!,
          turnInput.message.text,
        ).pipe(
          Effect.tapError((cause) =>
            admissionAbortController!.signal.aborted
              ? Effect.void
              : finalizeTurn(state, turn, "failed", {
                  failure: makeProviderFailure({ cause, class: "provider_error" }),
                }),
          ),
          Effect.catch((cause) =>
            admissionAbortController!.signal.aborted ? Effect.void : Effect.fail(cause),
          ),
          Effect.ensuring(
            Effect.all([
              Deferred.succeed(admissionSettled, undefined).pipe(Effect.ignore),
              Effect.sync(() => {
                if (turn.admissionAbortController === admissionAbortController) {
                  turn.admissionAbortController = null;
                }
              }),
            ]).pipe(Effect.asVoid),
          ),
        );
        if (turnIsLive(state, turn)) {
          const admissionAction = advanceOpenCodePromptAdmission(turn, "accepted");
          if (admissionAction === "reconcile-idle") {
            yield* reconcilePromptAdmission(state, turn);
          }
        }
      },
      (effect, turnInput) =>
        Effect.suspend(() => {
          const state = threads.get(nativeThreadId(turnInput.providerThread));
          const wake =
            turnInput.message.createdBy === "agent" &&
            turnInput.message.creationSource === "provider"
              ? state?.wake
              : null;
          return effect.pipe(
            Effect.onError(() =>
              state !== undefined && wake != null ? stopWake(state, wake) : Effect.void,
            ),
            Effect.mapError(
              (cause) =>
                new ProviderAdapter.ProviderAdapterTurnStartError({
                  driver: OPENCODE_PROVIDER,
                  threadId: turnInput.threadId,
                  providerThreadId: turnInput.providerThread.id,
                  runId: turnInput.runId,
                  cause,
                }),
            ),
          );
        }),
    ),
    steerTurn: Effect.fn("OpencodeAdapter.steerTurn")(
      function* (steerInput) {
        const sessionId = nativeThreadId(steerInput.providerThread);
        const state = threads.get(sessionId);
        const turn = state?.activeTurn;
        if (
          state === undefined ||
          turn === undefined ||
          turn === null ||
          turn.providerTurnId !== steerInput.providerTurnId ||
          turn.interrupted
        ) {
          return yield* protocolError(
            `OpenCode turn ${steerInput.providerTurnId} is not active`,
          );
        }
        const parsedModel = OpenCodeRuntime.parseOpenCodeModelSlug(turn.modelSelection.model);
        if (parsedModel === null) {
          return yield* protocolError(
            `OpenCode model '${turn.modelSelection.model}' must use provider/model format`,
          );
        }
        const text = (yield* providerMessageTextWithAttachmentPaths({
          text: steerInput.message.text,
          attachments: steerInput.message.attachments,
          resolveAttachmentPath: host.resolveAttachmentPath,
          resolveExtractedTextPath: host.resolveExtractedTextPath,
        })).trim();
        if (state.activeTurn !== turn || turn.interrupted || turn.finalized) {
          return yield* protocolError(
            `OpenCode turn ${steerInput.providerTurnId} is not active`,
          );
        }
        const files = OpenCodeRuntime.toOpenCodeFileParts({
          attachments: steerInput.message.attachments,
          resolveAttachmentPath: host.resolveAttachmentPath,
        });
        if (text.length === 0 && files.length === 0) {
          return yield* protocolError("OpenCode steering requires text or an attachment");
        }
        const parts = [
          ...(text.length === 0 ? [] : [{ type: "text" as const, text }]),
          ...files,
        ];
        const admissionMessageId = yield* makeOpenCodeMessageId(messageIdClock);
        while (turn.admissionAbortController !== null) {
          const pendingAdmission = turn.admissionSettled;
          yield* Deferred.await(pendingAdmission);
          // Another waiting steer may have claimed admission first.
          if (turn.admissionSettled === pendingAdmission) break;
        }
        if (state.activeTurn !== turn || turn.finalized || turn.interrupted) {
          return yield* protocolError(
            `OpenCode turn ${steerInput.providerTurnId} is not active`,
          );
        }
        // A retry of a steer whose earlier attempt may have reached OpenCode stays uncertain.
        if (!turn.admissionPending) turn.admissionUncertain = false;
        turn.admissionGeneration = state.nextAdmissionGeneration++;
        turn.admissionMessageId = admissionMessageId;
        turn.admissionPending = true;
        turn.admissionAccepted = false;
        turn.admissionMessageObserved = false;
        turn.idleDuringAdmission = false;
        turn.admissionSettled = Deferred.makeUnsafe<void>();
        // @effect-diagnostics-next-line abortControllerInEffect:off - Steering replaces the admission request independently of this command fiber.
        turn.admissionAbortController = new AbortController();
        if (turn.admissionMessageId !== null)
          turn.usage.promptMessageIds.add(turn.admissionMessageId);
        const admissionSettled = turn.admissionSettled;
        const admissionAbortController = turn.admissionAbortController;
        const generation = turn.admissionGeneration;
        const acceptAdmission = Effect.suspend(() =>
          state.activeTurn === turn &&
          !turn.finalized &&
          !turn.interrupted &&
          advanceOpenCodePromptAdmission(turn, "accepted") === "reconcile-idle"
            ? reconcilePromptAdmission(state, turn)
            : Effect.void,
        );
        yield* submitPrompt(
          state,
          turn,
          {
            sessionID: sessionId,
            messageID: turn.admissionMessageId,
            model: parsedModel,
            ...turnPromptOptions(turn),
            parts,
          },
          admissionAbortController!,
          steerInput.message.text,
        ).pipe(
          Effect.tapError((error) => {
            if (!promptAdmissionIsCurrent(state, turn, generation)) return Effect.void;
            if (isOpenCodePromptRejected(error) && !turn.admissionUncertain) {
              return reconcilePromptAdmission(state, turn);
            }
            // OpenCode may have taken this or an earlier attempt: wait for its output or Stop.
            turn.admissionUncertain = true;
            return acceptAdmission;
          }),
          Effect.ensuring(
            Effect.all([
              Deferred.succeed(admissionSettled, undefined).pipe(Effect.ignore),
              Effect.sync(() => {
                if (turn.admissionAbortController === admissionAbortController) {
                  turn.admissionAbortController = null;
                }
              }),
            ]).pipe(Effect.asVoid),
          ),
        );
        yield* acceptAdmission;
      },
      (effect, steerInput) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterSteerRunError({
                driver: OPENCODE_PROVIDER,
                providerThreadId: steerInput.providerThread.id,
                providerTurnId: steerInput.providerTurnId,
                cause,
              }),
          ),
        ),
    ),
    interruptTurn: Effect.fn("OpencodeAdapter.interruptTurn")(
      function* (interruptInput) {
        const sessionId = nativeThreadId(interruptInput.providerThread);
        const state = threads.get(sessionId);
        if (state === undefined) {
          if (interruptInput.requestRuntimeRestart !== true)
            return yield* protocolError(`OpenCode session ${sessionId} is not registered`);
          for (const controller of commandControllers.get(sessionId) ?? [])
            controller.abort();
          const descendants = yield* abortDescendants(sessionId).pipe(Effect.result);
          yield* interruptLaunchedSubagents(sessionId);
          if (descendants._tag === "Failure") return yield* descendants.failure;
          return;
        }
        return yield* state.lifecyclePermit.withPermit(
          Effect.gen(function* () {
            const turn = state.activeTurn;
            if (
              (turn === undefined || turn === null) &&
              interruptInput.requestRuntimeRestart === true
            ) {
              for (const controller of commandControllers.get(sessionId) ?? [])
                controller.abort();
              const wake = state.wake;
              if (wake !== null) yield* cancelWake(state, wake);
              else yield* cleanupSessionWork(state, Effect.void);
              return;
            }
            if (
              turn === undefined ||
              turn === null ||
              turn.providerTurnId !== interruptInput.providerTurnId
            ) {
              return yield* protocolError(
                `OpenCode turn ${interruptInput.providerTurnId} is not active`,
              );
            }
            turn.interrupted = true;
            for (const controller of commandControllers.get(sessionId) ?? [])
              controller.abort();
            const admissionWasPending = turn.admissionPending;
            cancelOpenCodePromptAdmission(turn, state!.nextAdmissionGeneration++);
            turn.admissionAbortController?.abort();
            if (turn.priorWakeSettled !== null)
              yield* Deferred.succeed(turn.priorWakeSettled, undefined);
            if (admissionWasPending) {
              // Local admission timeout must not block the server-side abort.
              yield* Deferred.await(turn.admissionSettled).pipe(
                Effect.timeout("10 seconds"),
                Effect.ignore,
              );
            }
            yield* cleanupSessionWork(
              state,
              sdkCall("session.abort", { sessionID: sessionId }, (signal) =>
                client.session.abort({ sessionID: sessionId }, { signal }),
              ).pipe(
                Effect.timeoutOrElse({
                  duration: OPENCODE_STOP_CONFIRM_TIMEOUT_MS,
                  orElse: () =>
                    Effect.fail(
                      new ProviderAdapter.ProviderAdapterInterruptTimeoutError({
                        driver: OPENCODE_PROVIDER,
                        providerThreadId: interruptInput.providerThread.id,
                        providerTurnId: interruptInput.providerTurnId,
                        timeoutMs: OPENCODE_STOP_CONFIRM_TIMEOUT_MS,
                      }),
                    ),
                }),
                Effect.catch((cause) =>
                  turn.finalized
                    ? Effect.void
                    : Effect.suspend(() => {
                        turn.interrupted = false;
                        return Effect.fail(cause);
                      }),
                ),
              ),
            );
          }),
        );
      },
      (effect, interruptInput) =>
        effect.pipe(
          Effect.mapError((cause) =>
            cause._tag === "ProviderAdapterInterruptTimeoutError"
              ? cause
              : new ProviderAdapter.ProviderAdapterInterruptError({
                  driver: OPENCODE_PROVIDER,
                  providerThreadId: interruptInput.providerThread.id,
                  providerTurnId: interruptInput.providerTurnId,
                  cause,
                }),
          ),
        ),
    ),
    respondToRuntimeRequest: Effect.fn("OpencodeAdapter.respondToRuntimeRequest")(
      function* (requestInput) {
        const pending = pendingRequests.get(String(requestInput.requestId));
        if (pending === undefined) {
          return yield* protocolError(
            `No pending OpenCode request ${requestInput.requestId}`,
          );
        }
        if (pending.question !== undefined) {
          if (requestInput.answers === undefined) {
            return yield* protocolError(
              `OpenCode question request ${requestInput.requestId} requires answers`,
            );
          }
          const answers = OpenCodeRuntime.toOpenCodeQuestionAnswers(
            pending.question,
            requestInput.answers,
          );
          yield* sdkCall(
            "question.reply",
            { requestID: pending.nativeRequestId, answers },
            (signal) =>
              client.question.reply(
                {
                  requestID: pending.nativeRequestId,
                  answers,
                },
                { signal },
              ),
          ).pipe(Effect.timeout("10 seconds"));
          return;
        }
        if (requestInput.decision === undefined) {
          return yield* protocolError(
            `OpenCode approval request ${requestInput.requestId} requires a decision`,
          );
        }
        const reply = OpenCodeRuntime.toOpenCodePermissionReply(requestInput.decision);
        yield* sdkCall(
          "permission.reply",
          { requestID: pending.nativeRequestId, reply },
          (signal) =>
            client.permission.reply(
              {
                requestID: pending.nativeRequestId,
                reply,
              },
              { signal },
            ),
        ).pipe(Effect.timeout("10 seconds"));
      },
      (effect, requestInput) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterRuntimeRequestResponseError({
                driver: OPENCODE_PROVIDER,
                requestId: requestInput.requestId,
                cause,
              }),
          ),
        ),
    ),
    rollbackThread: Effect.fn("OpencodeAdapter.rollbackThread")(
      function* (rollbackInput) {
        const sessionId = nativeThreadId(rollbackInput.providerThread);
        const state = threads.get(sessionId);
        if (state?.activeTurn !== null && state?.activeTurn !== undefined) {
          return yield* protocolError(
            `Cannot roll back OpenCode thread ${rollbackInput.providerThread.id} while a turn is active`,
          );
        }
        const response = yield* sdkCall("session.messages", { sessionID: sessionId }, () =>
          client.session.messages({ sessionID: sessionId }),
        );
        const messages = unwrapData("session.messages", response);
        let boundaryMessageId: string | undefined;
        if (rollbackInput.target.type === "thread_start") {
          boundaryMessageId = messages.find(({ info }) => info.role === "user")?.info.id;
        } else {
          boundaryMessageId = openCodeBoundaryAfterProviderTurn(
            rollbackInput.providerThreadTurns,
            rollbackInput.target.providerTurn.id,
          );
        }
        let retainedThread = rollbackInput.providerThread;
        if (boundaryMessageId !== undefined) {
          const boundaryIndex = messages.findIndex(
            ({ info }) => info.id === boundaryMessageId,
          );
          if (boundaryIndex < 0)
            return yield* protocolError(
              "The OpenCode rewind boundary is no longer available.",
            );
          const fork = unwrapData(
            "session.fork",
            yield* sdkCall(
              "session.fork",
              { sessionID: sessionId, messageID: boundaryMessageId },
              () =>
                client.session.fork({ sessionID: sessionId, messageID: boundaryMessageId }),
            ),
          );
          const retained = unwrapData(
            "session.messages",
            yield* sdkCall("session.messages", { sessionID: fork.id }, () =>
              client.session.messages({ sessionID: fork.id }),
            ),
          );
          if (retained.length !== boundaryIndex)
            return yield* protocolError(
              "OpenCode did not preserve the requested rewind boundary.",
            );
          yield* sdkCall("session.update", { sessionID: fork.id }, () =>
            client.session.update({
              sessionID: fork.id,
              permission: openCodePermissionRules(input.runtimePolicy),
            }),
          );
          retainedThread = {
            ...rollbackInput.providerThread,
            nativeThreadRef: providerRef(fork.id),
          };
          registerThread(fork, retainedThread, state?.appThread ?? null);
        }
        const snapshot = yield* readSnapshot(retainedThread);
        return {
          ...snapshot,
          providerThread: {
            ...snapshot.providerThread,
            nativeConversationHeadRef:
              rollbackInput.target.type === "provider_turn"
                ? rollbackInput.target.providerTurn.nativeTurnRef
                : null,
          },
        };
      },
      (effect, rollbackInput) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterRollbackThreadError({
                driver: OPENCODE_PROVIDER,
                providerThreadId: rollbackInput.providerThread.id,
                checkpointId: rollbackInput.target.checkpointId,
                cause,
              }),
          ),
        ),
    ),
  };
  return { runtimeSession };
};
