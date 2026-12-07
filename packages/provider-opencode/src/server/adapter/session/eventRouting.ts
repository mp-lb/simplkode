import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import type { Event as OpenCodeEvent } from "@opencode-ai/sdk/v2";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import type { OpenCodeThreadState } from "../sessionState.ts";
import { isMessageAbortedError, openCodeErrorMessage, terminalStatusForError } from "../errors.ts";
import { sessionWorkEventSessionId } from "../threads.ts";
import { advanceOpenCodePromptAdmission } from "../promptAdmission.ts";
import type { OpenCodeSessionState } from "./state.ts";
import type { OpenCodeSessionEvents } from "./events.ts";
import type { OpenCodeSessionRequests } from "./requests.ts";
import type { OpenCodeSessionSubagents } from "./subagents.ts";
import type { OpenCodeSessionTurnItems } from "./turnItems.ts";
import type { OpenCodeSessionTurns } from "./turns.ts";
import type { OpenCodeSessionMessages } from "./messages.ts";
import type { OpenCodeSessionWakes } from "./wakes.ts";

/** Routing OpenCode's events to their thread and turn. */
export const makeOpenCodeSessionEventRouting = (
  ctx: OpenCodeSessionState
    & OpenCodeSessionEvents
    & OpenCodeSessionRequests
    & OpenCodeSessionSubagents
    & OpenCodeSessionTurnItems
    & OpenCodeSessionTurns
    & OpenCodeSessionMessages
    & OpenCodeSessionWakes,
) => {
  const {
    busySessionIds,
    closingCell,
    emitCompactionItem,
    emitTodo,
    eventPermit,
    finalizeTurn,
    handleAssistantCompleted,
    handleMessageUpdated,
    handlePartDelta,
    handlePartUpdated,
    hasConnectedCell,
    logProtocolEvent,
    nativeStreamFailureCell,
    offerWake,
    relatedSessionOwners,
    rememberSettledRequest,
    resolveRuntimeRequest,
    routeRuntimeRequest,
    sessionErrorOutcomes,
    settleLaunchedSubagents,
    threads,
    unstartedSessionIds,
    updateProviderSession,
    updateProviderThread,
  } = ctx;
  // Callers hold eventPermit. A root user message with no engine turn starts a wake; its work stays
  // held, with that of children no turn has claimed yet, until startTurn takes it.
  const acceptEvent = Effect.fnUntraced(function* (event: OpenCodeEvent) {
    const sessionId = sessionWorkEventSessionId(event);
    const owner =
      sessionId === undefined
        ? undefined
        : (threads.get(sessionId) ?? relatedSessionOwners.get(sessionId));
    if (owner === undefined || sessionId === undefined) return yield* routeEvent(event);
    const wake = owner.wake;
    const isRoot = sessionId === owner.nativeSessionId;
    const rootStatus =
      isRoot && event.type === "session.status" ? event.properties.status.type : undefined;
    // A later execution buffered into the same wake is unsettled until its own idle. Its new
    // user message comes before busy, while prompt.ts may still be registering it.
    const newRootUserMessage =
      wake !== null &&
      isRoot &&
      event.type === "message.updated" &&
      event.properties.info.role === "user" &&
      !wake.events.some(
        (held) =>
          held.type === "message.updated" &&
          held.properties.info.id === event.properties.info.id,
      );
    if (
      wake !== null &&
      (rootStatus === "busy" || rootStatus === "retry" || newRootUserMessage) &&
      (yield* Deferred.isDone(wake.settled))
    ) {
      wake.settled = Deferred.makeUnsafe<void>();
    }
    if (wake?.cancelling) {
      if (!isRoot) return yield* routeEvent(event);
      wake.events.push(event);
      if (isRoot && (rootStatus === "busy" || rootStatus === "retry")) {
        wake.offered = true;
        yield* Deferred.succeed(wake.admission, true);
      } else if (
        isRoot &&
        (rootStatus === "idle" ||
          event.type === "session.idle" ||
          // OpenCode stays busy and auto-compacts after an overflow.
          (event.type === "session.error" &&
            event.properties.error?.name !== "ContextOverflowError"))
      ) {
        yield* Deferred.succeed(wake.admission, false);
        yield* Deferred.succeed(wake.settled, undefined);
      }
      return;
    }
    if (wake !== null && isRoot && (rootStatus === "idle" || event.type === "session.idle")) {
      yield* Deferred.succeed(wake.settled, undefined);
    }
    // Idle before busy: nothing ran, so the held user message was only an update.
    if (
      wake !== null &&
      !wake.offered &&
      isRoot &&
      (rootStatus === "idle" ||
        event.type === "session.idle" ||
        event.type === "session.error")
    ) {
      yield* Deferred.succeed(wake.admission, false);
      owner.wake = null;
    } else if (wake !== null && (wake.offered || isRoot)) {
      wake.events.push(event);
      if (!wake.offered && (rootStatus === "busy" || rootStatus === "retry")) {
        wake.offered = true;
        yield* Deferred.succeed(wake.admission, true);
        const threadId = owner.providerThread.appThreadId;
        if (threadId !== null) yield* offerWake(owner, wake, threadId);
      }
      return;
    }
    if (
      event.type === "message.updated" &&
      event.properties.info.role === "user" &&
      isRoot &&
      owner.parentSubagent === null &&
      owner.activeTurn === null &&
      owner.providerThread.appThreadId !== null &&
      !owner.userMessageIds.includes(event.properties.info.id) &&
      !closingCell.value &&
      nativeStreamFailureCell.value === null
    ) {
      owner.userMessageIds.push(event.properties.info.id);
      owner.wake = {
        events: [event],
        offered: false,
        cancelling: false,
        admission: Deferred.makeUnsafe<boolean>(),
        settled: Deferred.makeUnsafe<void>(),
      };
      return;
    }
    yield* routeEvent(event);
  });

  const handleEvent = Effect.fnUntraced(function* (event: OpenCodeEvent) {
    yield* logProtocolEvent({
      direction: "incoming",
      messageKind: "notification",
      method: event.type,
      payload: event,
    });
    // A slow native call only delays events, as on main; Stop goes through lifecyclePermit.
    yield* eventPermit.withPermit(acceptEvent(event));
  });

  const routeEvent = Effect.fnUntraced(function* (
    event: OpenCodeEvent,
    historicalRootSessionId?: string,
  ) {
    const historicalRoot =
      historicalRootSessionId !== undefined &&
      sessionWorkEventSessionId(event) === historicalRootSessionId;
    // A foreground prompt inherits held output, but has not submitted its own native work yet.
    if (
      historicalRoot &&
      (event.type === "session.status" ||
        event.type === "session.idle" ||
        event.type === "session.error")
    )
      return;
    switch (event.type) {
      case "server.connected":
        if (hasConnectedCell.value) {
          for (const state of threads.values()) {
            if (state.activeTurn !== null) state.activeTurn.usage.complete = false;
          }
        }
        hasConnectedCell.value = true;
        return;
      case "message.updated":
        yield* handleMessageUpdated(event);
        yield* handleAssistantCompleted(event, !historicalRoot);
        return;
      case "session.compacted": {
        const state = threads.get(event.properties.sessionID);
        if (state?.activeTurn !== undefined && state.activeTurn !== null) {
          state.activeTurn.contextOverflow = null;
          yield* emitCompactionItem(state, state.activeTurn);
        }
        return;
      }
      case "message.part.updated":
        yield* handlePartUpdated(event);
        return;
      case "message.part.delta":
        yield* handlePartDelta(event);
        return;
      case "todo.updated": {
        const state = threads.get(event.properties.sessionID);
        if (state?.activeTurn !== null && state?.activeTurn !== undefined) {
          yield* emitTodo(state, state.activeTurn, event.properties.todos);
        }
        return;
      }
      case "permission.asked":
        yield* routeRuntimeRequest(event.properties.id, event.properties.sessionID, {
          type: "permission",
          value: event.properties,
        });
        return;
      case "question.asked":
        yield* routeRuntimeRequest(event.properties.id, event.properties.sessionID, {
          type: "question",
          value: event.properties,
        });
        return;
      case "permission.replied":
      case "question.replied":
        rememberSettledRequest(event.properties.requestID);
        yield* resolveRuntimeRequest(event.properties.requestID, "resolved");
        return;
      case "question.rejected":
        rememberSettledRequest(event.properties.requestID);
        yield* resolveRuntimeRequest(event.properties.requestID, "cancelled");
        return;
      case "session.created":
      case "session.updated": {
        const info = event.properties.info;
        if (event.type === "session.created" && info.parentID !== undefined) {
          unstartedSessionIds.add(info.id);
        }
        if (info.parentID !== undefined && !threads.has(info.id)) {
          const owner = threads.get(info.parentID) ?? relatedSessionOwners.get(info.parentID);
          if (owner !== undefined) {
            relatedSessionOwners.set(info.id, owner);
          }
        }
        return;
      }
      case "session.deleted":
        relatedSessionOwners.delete(event.properties.info.id);
        busySessionIds.delete(event.properties.info.id);
        unstartedSessionIds.delete(event.properties.info.id);
        yield* settleLaunchedSubagents(event.properties.info.id, "interrupted");
        return;
      case "session.status": {
        const sessionId = event.properties.sessionID;
        unstartedSessionIds.delete(sessionId);
        switch (event.properties.status.type) {
          case "busy":
          case "retry":
            if (threads.has(sessionId) || relatedSessionOwners.has(sessionId)) {
              busySessionIds.add(sessionId);
            }
            break;
          case "idle":
            busySessionIds.delete(sessionId);
            break;
        }
        const state = threads.get(sessionId);
        if (state === undefined) return;
        if (state.activeTurn?.admissionPending) {
          state.activeTurn.admissionStatusSequence++;
        }
        if (event.properties.status.type === "busy") {
          yield* updateProviderThread(state, { status: "active" });
          return;
        }
        if (event.properties.status.type === "idle" && state.activeTurn !== null) {
          if (state.activeTurn.priorWakeSettled !== null) {
            if (state.activeTurn.contextOverflow !== null) {
              yield* finalizeTurn(state, state.activeTurn, "completed");
            } else yield* Deferred.succeed(state.activeTurn.priorWakeSettled, undefined);
            return;
          }
          if (state.activeTurn.admissionPending) {
            advanceOpenCodePromptAdmission(state.activeTurn, "idle");
            return;
          }
          yield* finalizeTurn(
            state,
            state.activeTurn,
            state.activeTurn.interrupted ? "interrupted" : "completed",
          );
        }
        if (event.properties.status.type === "idle") {
          yield* settleLaunchedSubagents(sessionId);
        }
        return;
      }
      case "session.idle": {
        busySessionIds.delete(event.properties.sessionID);
        unstartedSessionIds.delete(event.properties.sessionID);
        const state = threads.get(event.properties.sessionID);
        if (state?.activeTurn !== null && state?.activeTurn !== undefined) {
          if (state.activeTurn.priorWakeSettled !== null) {
            if (state.activeTurn.contextOverflow !== null) {
              yield* finalizeTurn(state, state.activeTurn, "completed");
            } else yield* Deferred.succeed(state.activeTurn.priorWakeSettled, undefined);
            return;
          }
          if (state.activeTurn.admissionPending) {
            state.activeTurn.admissionStatusSequence++;
            advanceOpenCodePromptAdmission(state.activeTurn, "idle");
            return;
          }
          yield* finalizeTurn(
            state,
            state.activeTurn,
            state.activeTurn.interrupted ? "interrupted" : "completed",
          );
        }
        yield* settleLaunchedSubagents(event.properties.sessionID);
        return;
      }
      case "session.error": {
        const overflowTurn =
          event.properties.error?.name === "ContextOverflowError" &&
          event.properties.sessionID !== undefined
            ? threads.get(event.properties.sessionID)?.activeTurn
            : undefined;
        if (overflowTurn !== undefined && overflowTurn !== null) {
          // OpenCode stays busy and auto-compacts; the turn fails only if it idles uncompacted.
          overflowTurn.contextOverflow = makeProviderFailure({
            message: openCodeErrorMessage(event),
            code: "ContextOverflowError",
            class: "provider_error",
          });
          return;
        }
        if (event.properties.sessionID !== undefined) {
          sessionErrorOutcomes.set(
            event.properties.sessionID,
            isMessageAbortedError(event) ? "interrupted" : "failed",
          );
        }
        const states =
          event.properties.sessionID === undefined
            ? Array.from(threads.values()).filter((state) => state.activeTurn !== null)
            : [threads.get(event.properties.sessionID)].filter(
                (state): state is OpenCodeThreadState => state !== undefined,
              );
        const error = event.properties.error;
        const usageLimit = error?.name === "APIError" && error.data.statusCode === 429;
        const failure = makeProviderFailure({
          message: openCodeErrorMessage(event),
          code: error?.name ?? null,
          class: usageLimit ? "usage_limit" : "provider_error",
        });
        if (
          !isMessageAbortedError(event) &&
          (event.properties.sessionID === undefined ||
            states.some((state) => state.parentSubagent === null))
        ) {
          yield* updateProviderSession("error", failure.message);
        }
        for (const state of states) {
          if (state.activeTurn !== null) {
            yield* finalizeTurn(
              state,
              state.activeTurn,
              terminalStatusForError(event, state.activeTurn),
              {
                failure,
                threadDisposition:
                  event.properties.sessionID === undefined ? "broken" : "reusable",
              },
            );
          }
        }
        return;
      }
      default:
        return;
    }
  });
  return { acceptEvent, handleEvent, routeEvent };
};

export type OpenCodeSessionEventRouting = ReturnType<typeof makeOpenCodeSessionEventRouting>;
