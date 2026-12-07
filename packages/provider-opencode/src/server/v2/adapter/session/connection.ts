import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Queue from "effect/Queue";
import * as Schedule from "effect/Schedule";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as OpenCode2Client from "../../OpenCode2Client.ts";
import { Session } from "@opencode/client/effect";
import { compareSemverVersions } from "@mp-lb/simplkode-shared/semver";
import { causeErrorTag } from "@mp-lb/simplkode-shared/observability";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import type { ThreadState, TurnTerminal } from "../sessionState.ts";
import { stringField, textOf } from "../fields.ts";
import { LOST_BACKGROUND } from "../errors.ts";
import { INVENTORY_TIMEOUT } from "../constants.ts";
import { promptOf } from "../turns.ts";
import {
  isPermanentRecoveryError,
  RECONCILE_TIMEOUT,
  RECONNECT_ATTEMPTS,
  RECONNECT_DELAY,
  whileAlive,
} from "../connection.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionGoals } from "./goals.ts";
import type { OpenCode2SessionModels } from "./models.ts";
import type { OpenCode2SessionTurnItems } from "./turnItems.ts";
import type { OpenCode2SessionTools } from "./tools.ts";
import type { OpenCode2SessionShells } from "./shells.ts";
import type { OpenCode2SessionRequests } from "./requests.ts";
import type { OpenCode2SessionFinishTurn } from "./finishTurn.ts";
import type { OpenCode2SessionWakes } from "./wakes.ts";
import type { OpenCode2SessionApprovals } from "./approvals.ts";
import type { OpenCode2SessionSettling } from "./settling.ts";
import type { OpenCode2SessionEvents } from "./events.ts";
import type { OpenCode2SessionBackground } from "./background.ts";

/**
 * Following the server: its event stream, reconnecting, backfilling and reconciling, polling
 * shell output, and reading models at open.
 */
export const makeOpenCode2SessionConnection = Effect.fnUntraced(function* (
  ctx: OpenCode2SessionInput
    & OpenCode2SessionState
    & OpenCode2SessionThreads
    & OpenCode2SessionGoals
    & OpenCode2SessionModels
    & OpenCode2SessionTurnItems
    & OpenCode2SessionTools
    & OpenCode2SessionShells
    & OpenCode2SessionRequests
    & OpenCode2SessionFinishTurn
    & OpenCode2SessionWakes
    & OpenCode2SessionApprovals
    & OpenCode2SessionSettling
    & OpenCode2SessionEvents
    & OpenCode2SessionBackground,
) {
  const {
    borrow,
    busy,
    callsAbove,
    clientCell,
    connectionCell,
    currentScopeCell,
    discardWakes,
    emitRetry,
    emitShell,
    emitText,
    emitTool,
    endExecution,
    events,
    executionEnd,
    fetchShellOutput,
    finishTurn,
    handleEvent,
    hasBackground,
    imageReport,
    lock,
    nativeGoalSupportCell,
    onAsked,
    ownerOf,
    pending,
    readGoal,
    readModels,
    reconnectedCell,
    recoverShells,
    requestTurn,
    rootOf,
    runningCalls,
    sessionCell,
    sessionOfEvent,
    sessionScope,
    sessionsOf,
    setSessionStatus,
    settleCall,
    settleRequest,
    shells,
    stopStrays,
    strays,
    streamFailureCell,
    supportsNativeGoals,
    syncRoster,
    syncRosterAncestors,
    threads,
    updateRetry,
  } = ctx;
  const failAll = Effect.fnUntraced(function* (message: string) {
    streamFailureCell.value = message;
    yield* Deferred.succeed(reconnectedCell.value, undefined);
    for (const state of threads.values()) {
      const failure = makeProviderFailure({ message, class: "transport_error" });
      yield* finishTurn(state, { status: "failed", failure }, "broken");
    }
    for (const state of threads.values()) {
      for (const call of runningCalls(state)) yield* settleCall(call, "failed");
      for (const [jobID, job] of state.imageJobs) {
        if (job.status !== "running") continue;
        yield* imageReport(state, { text: message, metadata: { jobID, state: "error" } });
      }
      for (const wake of state.wakes.splice(0)) wake.dropped = true;
      state.reports.clear();
      yield* syncRosterAncestors(state);
    }
    yield* setSessionStatus("error", message);
    yield* Queue.end(events);
  });
  const backfill = Effect.fnUntraced(function* (sessionId: string, state: ThreadState) {
    const turn = state.active;
    if (turn === undefined) return undefined;
    const promptId = promptOf(turn.providerTurn);
    const { before } = turn;
    if (promptId === undefined && before === undefined) return undefined;
    const start = before !== undefined ? before : promptId;
    const read = yield* OpenCode2Client.paginate(
      { sessionID: Session.ID.make(sessionId), order: "desc" as const, limit: 50 },
      clientCell.value.message.list,
    ).pipe(
      Stream.takeUntil((message) => message.id === start),
      Stream.runCollect,
      Effect.catchTags({ SessionNotFoundError: () => Effect.succeed(null) }),
    );
    return yield* lock.withPermit(
      Effect.gen(function* () {
        if (state.active !== turn) return undefined;
        if (read === null) return { outcome: "missing" as const };
        // Without this turn's start in history, all retrieved turns are older.
        const found = start === null || read.at(-1)?.id === start;
        if (!found) return undefined;
        const recent = before !== undefined && before !== null ? read.slice(0, -1) : read;
        for (const message of recent) {
          if (message.type === "user" && turn.steers.delete(message.id)) {
            turn.settledInbox.add(message.id);
          }
        }
        const idle = recent.find((message) => message.type === "idle");
        const assistant = recent.find((message) => message.type === "assistant");
        if (assistant?.retry !== undefined) {
          // Snapshots omit when the retry was scheduled, so only its remaining delay is known.
          yield* updateRetry(
            state,
            turn,
            assistant.retry,
            DateTime.toEpochMillis(assistant.retry.at) -
              DateTime.toEpochMillis(yield* DateTime.now),
          );
        } else if (
          turn.retry !== undefined &&
          assistant !== undefined &&
          assistant.error === undefined &&
          assistant.content.length > 0
        ) {
          yield* emitRetry(state, turn, "completed");
          turn.retry = undefined;
        }
        for (const message of recent.toReversed()) {
          if (message.type !== "assistant" || state.active !== turn) continue;
          const ordinals = { text: 0, reasoning: 0 };
          for (const [index, part] of message.content.entries()) {
            if (part.type === "text" || part.type === "reasoning") {
              const block = { assistantMessageID: message.id, ordinal: ordinals[part.type]++ };
              // OpenCode saves a block's text only when the block ends, so the last block of a
              // response still streaming stays open and keeps the text that already arrived.
              const open =
                message.time.streamed === undefined && index === message.content.length - 1;
              yield* emitText(
                state,
                turn,
                block,
                part.type,
                (text) => (open && !part.text.startsWith(text) ? text : part.text),
                !open,
              );
              continue;
            }
            if (part.type !== "tool") continue;
            turn.closingText = undefined;
            if (!turn.tools.has(part.id)) {
              turn.tools.set(part.id, { name: part.name, input: {} });
              turn.startedAt.set(part.id, yield* DateTime.now);
            }
            const tool = turn.tools.get(part.id)!;
            if (typeof part.state.input === "object" && part.state.input !== null) {
              tool.input = part.state.input as Record<string, unknown>;
            }
            if (part.state.status === "completed") {
              yield* emitTool(state, turn, part.id, "completed", {
                output: textOf(part.state.content),
                files: part.state.content.flatMap((content) =>
                  content.type === "file" ? [content] : [],
                ),
                metadata: part.state.metadata,
              });
              if (
                ![...state.imageJobs.values()].some(
                  (job) => job.turn === turn && job.toolId === part.id,
                )
              )
                turn.tools.delete(part.id);
            } else if (part.state.status === "error") {
              yield* emitTool(state, turn, part.id, "failed", {
                output: part.state.error.message,
                metadata: part.state.metadata,
              });
              turn.tools.delete(part.id);
            } else {
              yield* emitTool(state, turn, part.id, "running");
            }
          }
        }
        return idle === undefined ? undefined : { outcome: idle.outcome };
      }),
    );
  });

  // Restarts retain the previous session.outcome; without an idle item, the lost execution was interrupted.
  const recoverImages = Effect.fn("OpenCode2Adapter.recoverImages")(function* (
    state: ThreadState,
  ) {
    if (![...state.imageJobs.values()].some((job) => job.status === "running")) return;
    yield* OpenCode2Client.paginate(
      { sessionID: Session.ID.make(state.sessionId), type: "synthetic" as const, limit: 100 },
      clientCell.value.message.list,
    ).pipe(
      Stream.runForEach((message) =>
        message.type === "synthetic" &&
        stringField(message.metadata, "source") === "experimental_image_generate"
          ? imageReport(state, message)
          : Effect.void,
      ),
    );
    if (
      ![...state.imageJobs.values()].some((job) => job.status === "running") ||
      compareSemverVersions(connectionCell.value.version, "2.2.6") < 0
    )
      return;
    const jobs = yield* connectionCell.value.imageJobs(state.sessionId);
    for (const job of jobs) {
      if (job.status === "running") continue;
      yield* imageReport(state, {
        text: `Image generation ${job.status}. Output path: ${job.path} (${job.model}).`,
        metadata: { source: "experimental_image_generate", jobID: job.id, state: job.status },
      });
    }
  });

  const reconcile = Effect.fn("OpenCode2Adapter.reconcile")(function* () {
    // Read deepest sessions first; subagent turns end before their waiting parents.
    const running = [...threads]
      .filter(([, state]) => state.active !== undefined)
      .toSorted(([left], [right]) => callsAbove(right).length - callsAbove(left).length);
    const background = [...threads.values()].filter(
      (state) => state.subagent === undefined && hasBackground(state),
    );
    const marked = [...threads.values()].some((state) => state.unsettled);
    if (
      running.length === 0 &&
      background.length === 0 &&
      busy.size === 0 &&
      !marked &&
      strays.size === 0
    ) {
      return;
    }
    const active = { ...(yield* clientCell.value.session.active()) };
    for (const sessionId of busy) if (!(sessionId in active)) busy.delete(sessionId);
    for (const state of threads.values()) {
      if (state.unsettled && !(state.sessionId in active)) state.unsettledStarted = true;
    }
    for (const childId of strays.keys()) if (!(childId in active)) strays.delete(childId);
    for (const [sessionId, state] of running) {
      const turn = state.active;
      if (turn === undefined) continue;
      turn.missedEvents = true;
      const ended = yield* backfill(sessionId, state);
      if (ended?.outcome === "missing") {
        delete active[Session.ID.make(sessionId)];
        busy.delete(sessionId);
      }
      yield* lock.withPermit(
        Effect.gen(function* () {
          if (state.active !== turn) return;
          if (sessionId in active) {
            turn.heldEnd = undefined;
            return;
          }
          if (ended?.outcome === "missing") {
            return yield* finishTurn(state, { status: "interrupted" }, "broken");
          }
          const terminal: TurnTerminal =
            ended?.outcome === "succeeded"
              ? { status: turn.interrupted ? "interrupted" : "completed" }
              : ended?.outcome === "failed"
                ? {
                    status: "failed",
                    failure: makeProviderFailure({
                      message:
                        "OpenCode ended the turn with an error while simplkode was reconnecting.",
                      class: "provider_error",
                    }),
                  }
                : { status: "interrupted" };
          yield* endExecution(state, turn, terminal);
        }),
      );
    }
    for (const state of threads.values()) {
      yield* lock
        .withPermit(recoverImages(state).pipe(Effect.timeout(INVENTORY_TIMEOUT)))
        .pipe(Effect.ignore({ log: true }));
    }
    yield* lock.withPermit(
      Effect.gen(function* () {
        for (const state of background) {
          for (const call of runningCalls(state)) {
            const child = call.child?.sessionId;
            if (child === undefined || !(child in active)) {
              yield* settleCall(call, "interrupted", LOST_BACKGROUND);
            }
          }
          const sessions = sessionsOf(state);
          for (const session of sessions) {
            discardWakes(session, session.wakes.splice(0));
            session.reports.clear();
          }
          for (const session of sessions.toReversed()) yield* syncRoster(session);
        }
        // Stopped off the lock this reconcile holds; one still running waits for a Stop.
        for (const thread of new Set([...strays.values()].map(rootOf))) {
          yield* Effect.forkIn(stopStrays(thread), sessionScope);
        }
      }),
    );
    const listed = new Map<string, Set<string>>();
    for (const sessionId of Object.keys(active)) {
      const owner = ownerOf(sessionId);
      if (owner === undefined) continue;
      const turn = requestTurn(sessionId)?.turn;
      // Replies may settle during these reads; an older snapshot must not ask again.
      const known = new Set([...pending.values()].map((entry) => entry.native.id));
      const sessionID = Session.ID.make(sessionId);
      const [permissions, forms] = yield* Effect.all([
        clientCell.value.permission.list({ sessionID }),
        clientCell.value.session.form.list({ sessionID }),
      ]);
      yield* lock.withPermit(
        Effect.gen(function* () {
          if (ownerOf(sessionId) !== owner || requestTurn(sessionId)?.turn !== turn) return;
          listed.set(sessionId, new Set([...permissions, ...forms].map((request) => request.id)));
          const shown = new Set([...pending.values()].map((entry) => entry.native.id));
          for (const request of permissions) {
            if (!shown.has(request.id) && !known.has(request.id))
              yield* onAsked({ type: "permission", request });
          }
          for (const form of forms) {
            if (!shown.has(form.id) && !known.has(form.id))
              yield* onAsked({ type: "form", form });
          }
        }),
      );
    }
    yield* lock.withPermit(
      Effect.gen(function* () {
        for (const entry of Array.from(pending.values())) {
          if (listed.get(entry.sessionId)?.has(entry.native.id) !== true) {
            yield* settleRequest(entry, "cancelled");
          }
        }
      }),
    );
  });

  const reconnect = Effect.gen(function* () {
    // Release the borrow on every failure, including reconnect interruption, so spawned servers can idle-stop.
    const scope = yield* Scope.make();
    const { next, stream } = yield* Effect.gen(function* () {
      const next = yield* borrow.pipe(Effect.provideService(Scope.Scope, scope));
      const events = next.events.pipe(Effect.provideService(Scope.Scope, scope));
      return { next, stream: yield* whileAlive(next.processExit, events) };
    }).pipe(Effect.onError(() => Scope.close(scope, Exit.void)));
    const previous = currentScopeCell.value;
    connectionCell.value = next;
    clientCell.value = next.client;
    nativeGoalSupportCell.value = supportsNativeGoals();
    sessionCell.value = {
      ...sessionCell.value,
      capabilities: {
        ...sessionCell.value.capabilities,
        turns: { ...sessionCell.value.capabilities.turns, supportsNativeGoals: supportsNativeGoals() },
      },
    };
    currentScopeCell.value = scope;
    yield* Scope.close(previous, Exit.void);
    // A restarted server forgot simplkode's MCP servers; the next turn adds them again.
    // The gap may have started a pending prompt unseen, so none may set a later wake's boundary.
    for (const state of threads.values()) {
      state.mcp = undefined;
      state.goalFresh = false;
      state.goalRefreshing = false;
      state.goalRevision += 1;
      for (const prompt of state.externalPrompts.values()) prompt.leads = false;
    }
    if (supportsNativeGoals()) {
      yield* Effect.forEach(
        [...threads.values()],
        (state) => readGoal(state).pipe(Effect.ignore({ log: true })),
        { concurrency: 4, discard: true },
      ).pipe(Effect.timeout(INVENTORY_TIMEOUT), Effect.ignore({ log: true }));
    }
    for (const state of threads.values()) {
      yield* recoverShells(state).pipe(Effect.ignore({ log: true }));
    }
    // An owned process's exit, rather than a read deadline, bounds recovery; the bounded retry
    // below then borrows a restarted server. HTTP waits stay outside the event lock so Stop can still settle.
    yield* next.processExit === undefined
      ? reconcile().pipe(Effect.timeout(RECONCILE_TIMEOUT))
      : whileAlive(next.processExit, reconcile());
    return stream;
  }).pipe(
    // Borrows and process exits stay bounded; only a live owned process is waited on above.
    Effect.retry({
      times: RECONNECT_ATTEMPTS - 1,
      schedule: Schedule.spaced(RECONNECT_DELAY),
      ...(connectionCell.value.processExit === undefined
        ? {}
        : { while: (error: unknown) => !isPermanentRecoveryError(error) }),
    }),
  );
  yield* Effect.addFinalizer(() => Scope.close(currentScopeCell.value, Exit.void));
  const follow = (
    stream: Stream.Stream<OpenCode2Client.OpenCode2StreamEvent, unknown>,
  ): Effect.Effect<void> =>
    stream.pipe(
      Stream.runForEach((event) =>
        lock.withPermit(
          Effect.gen(function* () {
            yield* handleEvent(event);
            if (
              event.type === "session.execution.started" ||
              event.type === "unreadable.execution.started" ||
              executionEnd(event.type) ||
              event.type === "unreadable.execution.ended" ||
              event.type === "session.inbox.enqueued" ||
              event.type === "session.inbox.delivered" ||
              event.type === "session.inbox.cancelled"
            ) {
              const sessionId = sessionOfEvent(event);
              const state = sessionId === undefined ? undefined : threads.get(sessionId);
              if (state !== undefined) yield* syncRosterAncestors(state);
            }
          }),
        ),
      ),
      Effect.exit,
      Effect.flatMap(() =>
        Effect.gen(function* () {
          streamFailureCell.value = "The OpenCode event stream was lost. Reconnecting.";
          yield* Effect.logWarning("Lost the OpenCode event stream; reconnecting.");
          // Failures may contain URLs or response text; annotate only the tag and keep details in cause.
          const next = yield* reconnect.pipe(
            Effect.tapCause((cause) =>
              Effect.logWarning(
                "Could not reconnect to the OpenCode event stream; failing the session.",
                cause,
              ).pipe(Effect.annotateLogs({ errorTag: causeErrorTag(cause) })),
            ),
            Effect.option,
          );
          if (next._tag === "None") {
            return yield* lock.withPermit(
              failAll("The OpenCode event stream was lost and could not reconnect."),
            );
          }
          streamFailureCell.value = undefined;
          const done = reconnectedCell.value;
          reconnectedCell.value = yield* Deferred.make<void>();
          yield* Deferred.succeed(done, undefined);
          return yield* follow(next.value);
        }),
      ),
    );
  // Subscribed before any session or prompt call, so no event of theirs is missed.
  yield* follow(
    yield* connectionCell.value.events.pipe(Effect.provideService(Scope.Scope, currentScopeCell.value)),
  ).pipe(Effect.forkScoped);

  yield* Effect.gen(function* () {
    const snapshots = yield* lock.withPermit(
      Effect.sync(() =>
        [...shells]
          .filter(([, shell]) => shell.running)
          .map(([id, shell]) => ({
            id,
            shell,
            cursor: shell.cursor,
            output: shell.output,
            directory: shell.state.directory,
          })),
      ),
    );
    yield* Effect.forEach(
      snapshots,
      (snapshot) =>
        fetchShellOutput(snapshot.id, snapshot).pipe(
          Effect.flatMap((next) =>
            lock.withPermit(
              Effect.gen(function* () {
                const shell = shells.get(snapshot.id);
                // An exit, Stop, or recovery may have consumed this cursor while the request was in flight.
                if (
                  shell !== snapshot.shell ||
                  !shell.running ||
                  shell.cursor !== snapshot.cursor
                )
                  return;
                if (next.cursor <= shell.cursor) return;
                Object.assign(shell, next);
                yield* emitShell(snapshot.id, "running");
              }),
            ),
          ),
          Effect.ignore({ log: true }),
        ),
      { concurrency: 4, discard: true },
    );
  }).pipe(Effect.repeat(Schedule.spaced("2 seconds")), Effect.forkScoped);

  // External servers outlive simplkode; stop their turns before losing observation.
  if (connectionCell.value.external) {
    yield* Effect.addFinalizer(() =>
      Effect.forEach(
        [...threads].filter(([, state]) => state.active !== undefined),
        ([sessionId]) =>
          clientCell.value.session
            .interrupt({ sessionID: Session.ID.make(sessionId) })
            .pipe(Effect.timeout("1 second"), Effect.ignore({ log: true })),
        { concurrency: 8, discard: true },
      ),
    );
  }
  yield* readModels(sessionCell.value.cwd);
  return { failAll, backfill, recoverImages, reconcile, reconnect, follow };
});
