import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Stream from "effect/Stream";
import * as OpenCode2Client from "../../OpenCode2Client.ts";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import { Session, SessionMessage } from "@opencode/client/effect";
import type { ConversationMessage, ProviderThread } from "@mp-lb/simplkode-contracts";
import { OPENCODE_PROVIDER } from "../../../adapter.ts";
import type { Rule } from "../permissions.ts";
import type { ThreadState } from "../sessionState.ts";
import type { ModelRef } from "../models.ts";
import { ref, textOf } from "../fields.ts";
import { ACTIVE_CHECK_TIMEOUT } from "../constants.ts";
import { REQUEST_REPLY_TIMEOUT } from "../approvals.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionModels } from "./models.ts";
import type { OpenCode2SessionFinishTurn } from "./finishTurn.ts";

/** Native sessions: registering them, their titles, waiting for quiet, rollback and snapshots. */
export const makeOpenCode2SessionHistory = (
  ctx: OpenCode2SessionInput
    & OpenCode2SessionState
    & OpenCode2SessionThreads
    & OpenCode2SessionModels
    & OpenCode2SessionFinishTurn,
) => {
  const {
    busy,
    clearing,
    clientCell,
    driver,
    finishTurn,
    hasBackground,
    idAllocator,
    input,
    lock,
    newThreadState,
    stagedReverts,
    threads,
    withReportedModel,
  } = ctx;
  const writeTitle = Effect.fnUntraced(function* (state: ThreadState, title: string) {
    const next = title.trim();
    // An empty title asks OpenCode to generate one.
    if (next === "" || next === state.title) return;
    yield* clientCell.value.session.update({ sessionID: Session.ID.make(state.sessionId), title: next });
    state.title = next;
  });

  const register = (
    providerThread: ProviderThread,
    native: {
      readonly id: string;
      readonly model?: ModelRef | undefined;
      readonly agent?: string | undefined;
      readonly title?: string | undefined;
      readonly permissions?: ReadonlyArray<Rule> | undefined;
    },
    directory: string,
  ) => {
    providerThread = withReportedModel(providerThread, native.model);
    const existing = threads.get(native.id);
    if (existing !== undefined) {
      existing.providerThread = providerThread;
      existing.model = native.model;
      existing.directory = directory;
      existing.agent = native.agent ?? existing.agent;
      existing.title = native.title;
      existing.rules = native.permissions;
      return existing;
    }
    const state = newThreadState(native.id, providerThread, directory, undefined);
    state.model = native.model;
    state.agent = native.agent ?? state.agent;
    state.title = native.title;
    state.rules = native.permissions;
    threads.set(native.id, state);
    return state;
  };

  // Background reports can wake sessions into history being cut; rollback must wait for them too.
  const ensureQuiet = Effect.fnUntraced(function* (sessionId: string, verb: "roll back") {
    const state = threads.get(sessionId);
    // A stopped turn whose end was lost with the stream stays active here,
    // so OpenCode's own list decides whether it still runs.
    const stopped = state?.active?.interrupted === true ? state.active : undefined;
    const starts = state?.starts;
    const stillWorking = new ProviderAdapter.ProviderAdapterProtocolError({
      driver: OPENCODE_PROVIDER,
      detail: `Cannot ${verb} OpenCode session ${sessionId} while it is still working`,
    });
    const busyHere =
      state !== undefined &&
      ((stopped === undefined && (state.active !== undefined || busy.has(sessionId))) ||
        (verb === "roll back" && hasBackground(state)));
    const busyThere =
      !busyHere &&
      (state === undefined || state.unsettled || stopped !== undefined) &&
      sessionId in (yield* clientCell.value.session.active().pipe(Effect.timeout(ACTIVE_CHECK_TIMEOUT)));
    if (busyHere || busyThere) return yield* stillWorking;
    if (state === undefined || stopped === undefined) return;
    yield* lock.withPermit(
      Effect.gen(function* () {
        // A run that started during the check may postdate OpenCode's answer.
        if (state.starts !== starts) return yield* stillWorking;
        if (state.active !== stopped) return;
        // Its end may still arrive late; unsettled swallows it and makes the next turn await its start.
        // OpenCode reported it idle, so any later start is a new run.
        state.unsettled = true;
        state.unsettledStarted = true;
        busy.delete(sessionId);
        yield* finishTurn(state, { status: "interrupted" });
      }),
    );
  });

  const cancelStrandedSteers = Effect.fnUntraced(function* (state: ThreadState) {
    const sessionID = Session.ID.make(state.sessionId);
    for (const inboxID of Array.from(state.strandedSteers)) {
      const cancelled = yield* clientCell.value.session.inbox
        .cancel({ sessionID, inboxID: SessionMessage.ID.make(inboxID) })
        .pipe(
          Effect.timeout(REQUEST_REPLY_TIMEOUT),
          Effect.tapCause((cause) =>
            Effect.logWarning("Could not take back an OpenCode steer.", cause),
          ),
          Effect.exit,
          Effect.map(Exit.isSuccess),
        );
      if (cancelled) state.strandedSteers.delete(inboxID);
    }
  });

  // OpenCode 2.0.18 executes even unstaged revert clears; wait so that end cannot settle an engine turn.
  const clearRevert = Effect.fnUntraced(function* (sessionId: string) {
    const settled = yield* Deferred.make<void>();
    clearing.set(sessionId, settled);
    yield* clientCell.value.session.revert
      .clear({ sessionID: Session.ID.make(sessionId) })
      .pipe(
        Effect.andThen(Deferred.await(settled)),
        Effect.timeout(REQUEST_REPLY_TIMEOUT),
        Effect.ensuring(Effect.sync(() => clearing.delete(sessionId))),
      );
    stagedReverts.delete(sessionId);
  });

  // Failed/interrupted rollbacks must clear staged reverts before the next prompt commits them.
  // Leave files to the engine's checkpoints; history-only rewinds must preserve them.
  const rollBackTo = Effect.fnUntraced(function* (
    sessionId: string,
    boundary: SessionMessage.ID,
  ) {
    const sessionID = Session.ID.make(sessionId);
    // Bound each step so unresponsive servers cannot hold the gate and block the next turn.
    yield* clientCell.value.session.revert.stage({ sessionID, messageID: boundary, files: false }).pipe(
      Effect.timeout(REQUEST_REPLY_TIMEOUT),
      Effect.andThen(
        clientCell.value.session.revert.commit({ sessionID }).pipe(Effect.timeout(REQUEST_REPLY_TIMEOUT)),
      ),
      Effect.onError(() =>
        clearRevert(sessionId).pipe(
          Effect.tapError(() => Effect.sync(() => stagedReverts.add(sessionId))),
          Effect.ignore({ log: true }),
        ),
      ),
    );
  });

  // Rollback must validate full history before native mutation; forks only need prompts.
  const userMessages = (sessionId: string, types?: ReadonlyArray<"user" | "synthetic">) =>
    Stream.fromIterable(types ?? [undefined]).pipe(
      Stream.flatMap((type) =>
        OpenCode2Client.paginate(
          {
            sessionID: Session.ID.make(sessionId),
            limit: 100,
            ...(type === undefined ? {} : { type }),
          },
          clientCell.value.message.list,
        ),
      ),
      Stream.runCollect,
      Effect.map(
        (messages) =>
          new Set(
            messages.flatMap((message) =>
              message.type === "user" || message.type === "synthetic" ? [String(message.id)] : [],
            ),
          ),
      ),
    );

  const snapshotOf = Effect.fnUntraced(function* (
    providerThread: ProviderThread,
    sessionId: string,
  ) {
    const history = yield* OpenCode2Client.paginate(
      { sessionID: Session.ID.make(sessionId), order: "asc" as const, limit: 100 },
      clientCell.value.message.list,
    ).pipe(Stream.runCollect);
    const snapshotAt = yield* DateTime.now;
    const messages = history.flatMap((message): Array<ConversationMessage> => {
      const text =
        message.type === "user"
          ? message.text
          : message.type === "assistant"
            ? textOf(message.content)
            : "";
      if (text.length === 0 || (message.type !== "user" && message.type !== "assistant")) {
        return [];
      }
      const createdAt = message.time.created;
      return [
        {
          createdBy: message.type === "user" ? "user" : "agent",
          creationSource: "provider",
          id: idAllocator.derive.messageFromProviderItem({
            driver,
            nativeItemId: message.id,
          }),
          threadId: providerThread.appThreadId ?? input.threadId,
          runId: null,
          nodeId: null,
          role: message.type,
          text,
          attachments: [],
          streaming: false,
          createdAt,
          updatedAt: createdAt,
        },
      ];
    });
    const lastUser = history.findLast((message) => message.type === "user")?.id;
    return {
      providerThread: {
        ...providerThread,
        providerSessionId: input.providerSessionId,
        nativeConversationHeadRef: lastUser === undefined ? null : ref(lastUser, "weak"),
        status: "idle" as const,
        updatedAt: snapshotAt,
      },
      messages,
      runtimeRequests: [],
    };
  });

  const removeMcp = (mcp: { readonly name: string; readonly directory: string }) =>
    Effect.suspend(() =>
      clientCell.value.mcp.remove({ server: mcp.name, location: { directory: mcp.directory } }),
    ).pipe(Effect.timeout("5 seconds"), Effect.ignore({ log: true }));
  return {
    writeTitle,
    register,
    ensureQuiet,
    cancelStrandedSteers,
    clearRevert,
    rollBackTo,
    userMessages,
    snapshotOf,
    removeMcp,
  };
};

export type OpenCode2SessionHistory = ReturnType<typeof makeOpenCode2SessionHistory>;
