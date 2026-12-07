import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import * as OpenCode2Client from "../../OpenCode2Client.ts";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import { Session, Skill } from "@opencode/client/effect";
import { Mcp } from "@opencode/schema/mcp";
import { parseGoalCommand, type ProviderTurn } from "@mp-lb/simplkode-contracts";
import {
  buildRuntimeInstructions,
} from "@mp-lb/simplkode-provider-core/server/runtimeInstructions";
import {
  orchestrationSystemPrompt,
} from "@mp-lb/simplkode-provider-core/server/orchestrationInstructions";
import { compareSemverVersions } from "@mp-lb/simplkode-shared/semver";
import type { ActiveTurn, ThreadState } from "../sessionState.ts";
import { ref } from "../fields.ts";
import {
  ACTIVE_CHECK_TIMEOUT,
  INSTRUCTIONS_KEY,
  INVENTORY_TIMEOUT,
  LEGACY_INSTRUCTIONS_KEY,
  MCP_TOOL_RELOAD_SETTLE,
} from "../constants.ts";
import { commandOf, isContinuation, turnPromptId, wakeTurnId } from "../turns.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionGoals } from "./goals.ts";
import type { OpenCode2SessionTurns } from "./turns.ts";
import type { OpenCode2SessionFinishTurn } from "./finishTurn.ts";
import type { OpenCode2SessionSettling } from "./settling.ts";
import type { OpenCode2SessionHistory } from "./history.ts";
import type { OpenCode2SessionPrompts } from "./prompts.ts";

/** Starting a turn: preparing it, beginning it and submitting its prompt. */
export const makeOpenCode2SessionStartTurn = (
  ctx: OpenCode2SessionInput
    & OpenCode2SessionState
    & OpenCode2SessionThreads
    & OpenCode2SessionGoals
    & OpenCode2SessionTurns
    & OpenCode2SessionFinishTurn
    & OpenCode2SessionSettling
    & OpenCode2SessionHistory
    & OpenCode2SessionPrompts,
) => {
  const {
    busy,
    clientCell,
    connectionCell,
    driver,
    emitProviderThread,
    emitProviderTurn,
    endExecution,
    finishTurn,
    host,
    idAllocator,
    input,
    lock,
    makeTurn,
    mcpServerNameFor,
    mcpSessions,
    promptFiles,
    promptText,
    readGoal,
    removeMcp,
    setSessionStatus,
    skillsMentioned,
    streamFailureCell,
    supportsNativeGoals,
    threads,
  } = ctx;
  const prepareTurn = Effect.fnUntraced(function* (
    sessionId: string,
    state: ThreadState,
    turnInput: ProviderAdapter.ProviderAdapterTurnInput,
  ) {
    const mcpSession = yield* mcpSessions.read(turnInput.threadId);
    const directory = turnInput.runtimePolicy.cwd ?? host.paths.cwd;
    const name = yield* mcpServerNameFor(turnInput.threadId);
    // An external server may not reach simplkode's MCP endpoint, as with 1.x.
    const wanted =
      mcpSession === undefined || connectionCell.value.external
        ? undefined
        : { name, directory, credential: mcpSession.authorizationHeader };
    if (
      state.mcp !== undefined &&
      (wanted === undefined ||
        state.mcp.directory !== wanted.directory ||
        state.mcp.credential !== wanted.credential)
    ) {
      yield* removeMcp(state.mcp);
      state.mcp = undefined;
    }
    // Idle Location eviction drops runtime MCP servers without clearing this cache.
    // Re-adding an unchanged config keeps its existing connection.
    let mcpAvailable = false;
    if (wanted !== undefined) {
      const fresh = state.mcp === undefined;
      mcpAvailable = yield* clientCell.value.mcp
        .add({
          server: name,
          location: { directory },
          config: new Mcp.RemoteConfig({
            type: "remote",
            url: mcpSession!.endpoint,
            headers: { Authorization: wanted.credential },
            oauth: false,
          }),
        })
        .pipe(
          Effect.timeout(INVENTORY_TIMEOUT),
          Effect.as(true),
          Effect.catchCause((cause) =>
            Effect.logWarning("Could not add simplkode's MCP server to OpenCode.", cause).pipe(
              Effect.as(false),
            ),
          ),
        );
      if (mcpAvailable) state.mcp = wanted;
      // Before 2.2.6, OpenCode loads a new server's tools 100 ms after it connects, and a prompt sent sooner lacks them.
      if (mcpAvailable && fresh && compareSemverVersions(connectionCell.value.version, "2.2.6") < 0) {
        yield* Effect.sleep(MCP_TOOL_RELOAD_SETTLE);
      }
    }
    const instructions = [
      buildRuntimeInstructions({
        harness: "OpenCode",
        model: turnInput.modelSelection.model,
        runtimePolicy: turnInput.runtimePolicy,
      }),
      orchestrationSystemPrompt(mcpAvailable),
    ]
      .filter((part) => part !== undefined && part.length > 0)
      .join("\n\n");
    if (instructions !== state.instructions) {
      // A session from before the rename to simplkode holds them under the old key too.
      if (state.instructions === undefined) {
        yield* clientCell.value.session.instructions.entry
          .remove({ sessionID: Session.ID.make(sessionId), key: LEGACY_INSTRUCTIONS_KEY })
          .pipe(Effect.ignore);
      }
      yield* clientCell.value.session.instructions.entry.put({
        sessionID: Session.ID.make(sessionId),
        key: INSTRUCTIONS_KEY,
        value: instructions,
      });
      state.instructions = instructions;
    }
  });

  const markBefore = (sessionId: string, before: string | null) =>
    Effect.sync(() => {
      const turn = threads.get(sessionId)?.active;
      if (turn !== undefined) turn.before = before;
    });

  const beginTurn = Effect.fn("OpenCode2Adapter.beginTurn")(function* (
    state: ThreadState,
    turnInput: ProviderAdapter.ProviderAdapterTurnInput,
    awaitingStart: boolean,
  ) {
    const startedAt = yield* DateTime.now;
    const nativeTurnId = `${state.sessionId}:attempt:${turnInput.attemptId}`;
    const providerTurn: ProviderTurn = {
      id: idAllocator.derive.providerTurn({ driver, nativeTurnId }),
      providerThreadId: turnInput.providerThread.id,
      nodeId: turnInput.rootNodeId,
      runAttemptId: turnInput.attemptId,
      nativeTurnRef: ref(
        isContinuation(turnInput)
          ? wakeTurnId(state.sessionId, turnInput.attemptId)
          : turnPromptId(state.sessionId, turnInput.attemptId),
        "weak",
      ),
      ordinal: turnInput.providerTurnOrdinal,
      status: "running",
      startedAt,
      completedAt: null,
    };
    const turn = makeTurn(turnInput, providerTurn, { scope: "", awaitingStart });
    if (streamFailureCell.value !== undefined) {
      return yield* new ProviderAdapter.ProviderAdapterEventStreamError({
        driver,
        providerSessionId: input.providerSessionId,
        cause: streamFailureCell.value,
      });
    }
    state.active = turn;
    state.sessionScopedBackground = false;
    yield* emitProviderTurn(turn, providerTurn);
    state.providerThread = {
      ...state.providerThread,
      status: "active",
      firstRunOrdinal: state.providerThread.firstRunOrdinal ?? turnInput.runOrdinal,
      lastRunOrdinal: turnInput.runOrdinal,
      updatedAt: startedAt,
    };
    yield* emitProviderThread(state);
    yield* setSessionStatus("running", null);
    return turn;
  });

  const submit = Effect.fnUntraced(function* (
    sessionId: string,
    turnInput: ProviderAdapter.ProviderAdapterTurnInput,
    state: ThreadState,
    turn: ActiveTurn,
  ) {
    const sessionID = Session.ID.make(sessionId);
    const sending = () => {
      if (state.active !== turn || turn.interrupted) return false;
      turn.unsent = false;
      return true;
    };
    const finishControl = lock.withPermit(
      Effect.suspend(() =>
        state.active === turn ? finishTurn(state, { status: "completed" }) : Effect.void,
      ),
    );
    const text = turnInput.message.text.trim();
    const bare = turnInput.message.attachments.length === 0;
    const id = turnPromptId(sessionId, turnInput.attemptId);
    const goalCommand = supportsNativeGoals() ? parseGoalCommand(turnInput.message) : null;
    if (goalCommand?.type === "show") {
      if (!sending()) return;
      yield* readGoal(state);
      return yield* finishControl;
    }
    if (bare && text === "/compact") {
      if (!sending()) return;
      return yield* clientCell.value.session.compact({ sessionID, id }).pipe(Effect.asVoid);
    }
    const location = { directory: turnInput.runtimePolicy.cwd ?? host.paths.cwd };
    const command = bare ? commandOf(text) : undefined;
    if (command !== undefined) {
      const commands = yield* clientCell.value.command.list({ location }).pipe(
        Effect.timeout(INVENTORY_TIMEOUT),
        Effect.map((list) => list.data),
        Effect.orElseSucceed(() => []),
      );
      if (commands.some((entry) => entry.name === command.name)) {
        // session.command neither accepts nor returns our ID; record the preceding history boundary.
        const newest = yield* clientCell.value.message.list({ sessionID, order: "desc", limit: 1 });
        const before = newest.data[0]?.id ?? null;
        yield* markBefore(sessionId, before);
        if (!sending()) return;
        if (goalCommand?.type === "pause" || goalCommand?.type === "clear") {
          // OpenCode rejects pausing or clearing a missing goal; Codex treats that as a no-op.
          yield* clientCell.value.session.command({ sessionID, ...command }).pipe(
            Effect.catchIf(
              (error) =>
                error._tag === "CommandExecutionError" && error.message === "No goal is set.",
              () => Effect.void,
            ),
          );
          return yield* finishControl;
        }
        yield* clientCell.value.session.command({ sessionID, ...command });
        // A command that never prompts the model starts no execution, so no event ends its turn.
        const idle = () => state.active === turn && !busy.has(sessionId);
        if (!idle()) return;
        const active = yield* clientCell.value.session
          .active()
          .pipe(Effect.timeout(ACTIVE_CHECK_TIMEOUT), Effect.option);
        if (active._tag === "None") {
          return yield* Effect.logWarning("Could not check whether an OpenCode command started.");
        }
        if (sessionId in active.value) return;
        // An execution that already ended left history behind; its events may still trail this reply.
        const ran = yield* OpenCode2Client.paginate(
          { sessionID, order: "desc" as const, limit: 1 },
          clientCell.value.message.list,
        ).pipe(
          Stream.takeWhile((message) => message.id !== before),
          Stream.filter(
            (message) =>
              message.type === "user" || message.type === "assistant" || message.type === "idle",
          ),
          Stream.runHead,
          Effect.timeout(ACTIVE_CHECK_TIMEOUT),
          Effect.option,
        );
        if (ran._tag === "None") {
          return yield* Effect.logWarning("Could not check whether an OpenCode command ran.");
        }
        if (ran.value._tag === "Some") return;
        return yield* lock.withPermit(
          Effect.suspend(() =>
            idle()
              ? endExecution(state, turn, {
                  status: turn.interrupted ? "interrupted" : "completed",
                })
              : Effect.void,
          ),
        );
      }
    }
    const skills = yield* skillsMentioned(location, text);
    const files = yield* promptFiles(turnInput.message.attachments);
    const messageText = turnInput.resume ? "" : yield* promptText(turnInput);
    if (!sending()) return;
    return yield* clientCell.value.session
      .prompt({
        sessionID,
        id,
        text: messageText,
        ...(files.length === 0 ? {} : { files }),
        ...(skills.length === 0
          ? {}
          : { skills: skills.map((id) => ({ id: Skill.ID.make(id) })) }),
      })
      .pipe(Effect.asVoid);
  });
  return { prepareTurn, markBefore, beginTurn, submit };
};

export type OpenCode2SessionStartTurn = ReturnType<typeof makeOpenCode2SessionStartTurn>;
