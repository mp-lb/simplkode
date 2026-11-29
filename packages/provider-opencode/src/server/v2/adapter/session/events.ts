import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import type * as OpenCode2Client from "../../OpenCode2Client.ts";
import { readableProviderErrorMessage } from "../../../providerErrorMessage.ts";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import type { ActiveTurn, SubagentCall, ThreadState } from "../sessionState.ts";
import { stringField, subagentOutput, textOf } from "../fields.ts";
import { decodeGoal } from "../schemas.ts";
import { claudeUsageLimit, isUsageLimit } from "../errors.ts";
import { isOwnPrompt } from "../turns.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionGoals } from "./goals.ts";
import type { OpenCode2SessionModels } from "./models.ts";
import type { OpenCode2SessionTurnItems } from "./turnItems.ts";
import type { OpenCode2SessionTools } from "./tools.ts";
import type { OpenCode2SessionSubagents } from "./subagents.ts";
import type { OpenCode2SessionShells } from "./shells.ts";
import type { OpenCode2SessionRequests } from "./requests.ts";
import type { OpenCode2SessionFinishTurn } from "./finishTurn.ts";
import type { OpenCode2SessionWakes } from "./wakes.ts";
import type { OpenCode2SessionApprovals } from "./approvals.ts";
import type { OpenCode2SessionSettling } from "./settling.ts";

/** Translating OpenCode's events into provider events, and routing them to their thread. */
export const makeOpenCode2SessionEvents = (
  ctx: OpenCode2SessionState
    & OpenCode2SessionThreads
    & OpenCode2SessionGoals
    & OpenCode2SessionModels
    & OpenCode2SessionTurnItems
    & OpenCode2SessionTools
    & OpenCode2SessionSubagents
    & OpenCode2SessionShells
    & OpenCode2SessionRequests
    & OpenCode2SessionFinishTurn
    & OpenCode2SessionWakes
    & OpenCode2SessionApprovals
    & OpenCode2SessionSettling,
) => {
  const {
    announced,
    attachChild,
    busy,
    childOwners,
    clearing,
    emitCompaction,
    emitDeliveredReport,
    emitExternalPrompt,
    emitProviderThread,
    emitRetry,
    emitShell,
    emitSubagent,
    emitText,
    emitTool,
    endExecution,
    endIfSettled,
    holderOf,
    onAsked,
    onReport,
    onWake,
    ordinalOf,
    ownerOf,
    pending,
    readShellOutput,
    refreshGoal,
    replayingCell,
    settleCall,
    settleRequest,
    shellInfo,
    shells,
    startChildTurn,
    strays,
    supportsNativeGoals,
    syncRosterAncestors,
    takeReports,
    threads,
    updateGoal,
    updateRetry,
    withReportedModel,
  } = ctx;
  const sessionOfEvent = (event: OpenCode2Client.OpenCode2StreamEvent) =>
    event.type === "unreadable.execution.ended" || event.type === "unreadable.execution.started"
      ? event.sessionID
      : event.type === "form.created"
        ? event.data.form.sessionID
        : "sessionID" in event.data && typeof event.data.sessionID === "string"
          ? event.data.sessionID
          : undefined;

  const executionEnd = (type: string) =>
    type === "session.execution.succeeded" ||
    type === "session.execution.failed" ||
    type === "session.execution.interrupted";

  const startCall = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    toolId: string,
  ) {
    const nativeId = `${turn.scope}${toolId}`;
    const call: SubagentCall = {
      toolId,
      nativeId,
      state,
      turn,
      ordinal: ordinalOf(turn, nativeId),
      startedAt: yield* DateTime.now,
      prompt: "",
      title: null,
      agent: undefined,
      model: null,
      background: false,
      run: undefined,
      answer: undefined,
      child: undefined,
      status: "running",
      result: null,
      completedAt: null,
    };
    turn.usedSubagents = true;
    state.calls.set(toolId, call);
    yield* emitSubagent(call);
  });

  const onTurnEvent = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    event: OpenCode2Client.OpenCode2StreamEvent,
  ) {
    // OpenCode sends nothing when a retry goes through; the provider's first output marks it.
    if (
      turn.retry !== undefined &&
      (event.type === "session.text.started" ||
        event.type === "session.reasoning.started" ||
        event.type === "session.tool.input.started")
    ) {
      yield* emitRetry(state, turn, "completed");
      turn.retry = undefined;
    }
    switch (event.type) {
      case "session.text.started":
      case "session.reasoning.started":
      case "session.text.delta":
      case "session.reasoning.delta":
      case "session.text.ended":
      case "session.reasoning.ended": {
        const data = event.data;
        const kind = event.type.startsWith("session.text.") ? "text" : "reasoning";
        return yield* emitText(state, turn, data, kind, (text) =>
          "delta" in data ? text + data.delta : "text" in data ? data.text : text,
        );
      }
      case "session.tool.input.started":
        turn.closingText = undefined;
        if (event.data.name === "question") return;
        if (event.data.name === "subagent") return yield* startCall(state, turn, event.data.id);
        turn.tools.set(event.data.id, { name: event.data.name, input: {} });
        turn.startedAt.set(event.data.id, yield* DateTime.now);
        return yield* emitTool(state, turn, event.data.id, "running");
      case "session.tool.called": {
        const call = state.calls.get(event.data.id);
        if (call !== undefined) {
          const { input } = event.data;
          call.prompt = stringField(input, "prompt") ?? call.prompt;
          call.title = stringField(input, "description") ?? call.title;
          call.agent = stringField(input, "agent");
          call.model = stringField(input, "model") ?? call.model;
          call.background = input["background"] === true;
          return yield* emitSubagent(call);
        }
        const tool = turn.tools.get(event.data.id);
        if (tool !== undefined) tool.input = event.data.input;
        return yield* emitTool(state, turn, event.data.id, "running");
      }
      case "session.tool.progress": {
        const call = state.calls.get(event.data.id);
        const childId = stringField(event.data.metadata, "sessionID");
        if (call !== undefined && childId !== undefined) yield* attachChild(call, childId);
        return;
      }
      case "session.tool.success": {
        const call = state.calls.get(event.data.id);
        if (call !== undefined) {
          const childId = stringField(event.data.metadata, "sessionID");
          if (childId !== undefined) yield* attachChild(call, childId);
          // Background and joined-background calls return at launch; reports settle them.
          if (event.data.metadata?.["status"] === "running") {
            if (call.background) return;
            call.background = true;
            return yield* emitSubagent(call);
          }
          return yield* settleCall(call, "completed", subagentOutput(textOf(event.data.content)));
        }
        const shellId = stringField(event.data.metadata, "shellID");
        const tool = turn.tools.get(event.data.id);
        if (
          shellId !== undefined &&
          tool?.name === "shell" &&
          event.data.metadata?.["exit"] === undefined &&
          event.data.metadata?.["signal"] === undefined &&
          event.data.metadata?.["timeout"] !== true
        ) {
          shells.set(shellId, {
            state,
            turn,
            toolId: event.data.id,
            tool,
            command: stringField(tool.input, "command") ?? "Shell command",
            running: true,
            output: "",
            cursor: 0,
          });
          const known = shellInfo.get(shellId);
          const ended = replayingCell.value?.ended.get(shellId);
          const tracked = shells.get(shellId)!;
          tracked.running =
            ended === undefined && (known === undefined || known.status === "running");
          yield* readShellOutput(shellId, !tracked.running).pipe(Effect.ignore({ log: true }));
          yield* emitShell(
            shellId,
            tracked.running
              ? "running"
              : (ended?.status ??
                  (known?.status === "killed"
                    ? "interrupted"
                    : known?.exit === 0
                      ? "completed"
                      : "failed")),
            ended?.exit ?? known?.exit,
          );
          if (ended !== undefined) shells.delete(shellId);
          yield* syncRosterAncestors(state);
          return;
        }
        if (shellId !== undefined) shellInfo.delete(shellId);
        const output = textOf(event.data.content);
        yield* emitTool(state, turn, event.data.id, "completed", {
          output,
          files: event.data.content.flatMap((part) => (part.type === "file" ? [part] : [])),
          metadata: event.data.metadata,
        });
        if (
          ![...state.imageJobs.values()].some(
            (job) => job.turn === turn && job.toolId === event.data.id,
          )
        )
          turn.tools.delete(event.data.id);
        return;
      }
      case "session.tool.failed": {
        const aborted = event.data.error.type === "aborted";
        const call = state.calls.get(event.data.id);
        if (call !== undefined) {
          return yield* settleCall(
            call,
            aborted ? "interrupted" : "failed",
            event.data.error.message,
          );
        }
        yield* emitTool(state, turn, event.data.id, aborted ? "interrupted" : "failed", {
          output: event.data.error.message,
          metadata: event.data.metadata,
        });
        turn.tools.delete(event.data.id);
        return;
      }
      case "session.compaction.started":
        turn.compaction = {
          nativeId: `${turn.providerTurn.id}:compaction:${turn.compactions++}`,
          startedAt: yield* DateTime.now,
        };
        return yield* emitCompaction(state, turn, "running");
      case "session.compaction.ended":
        return yield* emitCompaction(state, turn, "completed", event.data.text);
      case "session.compaction.failed":
        return yield* emitCompaction(state, turn, "failed");
      case "session.step.started":
        turn.startedSteps += 1;
        turn.models.add(`${event.data.model.providerID}/${event.data.model.id}`);
        return;
      case "session.step.ended":
      case "session.step.failed": {
        const tokens = event.data.tokens;
        if (tokens === undefined) return;
        turn.steps += 1;
        turn.lastStep = tokens;
        turn.usage.input += tokens.input + tokens.cache.read + tokens.cache.write;
        turn.usage.cached += tokens.cache.read;
        turn.usage.cacheWrite += tokens.cache.write;
        turn.usage.output += tokens.output + tokens.reasoning;
        turn.usage.reasoning += tokens.reasoning;
        return;
      }
      case "session.retry.scheduled":
        return yield* updateRetry(state, turn, event.data, event.data.at - event.created);
      case "session.execution.started":
        turn.heldEnd = undefined;
        return;
      case "session.execution.succeeded":
        return yield* endExecution(state, turn, {
          status: turn.interrupted ? "interrupted" : "completed",
        });
      case "session.execution.interrupted":
        return yield* endExecution(state, turn, { status: "interrupted" });
      case "session.execution.failed": {
        const { type, message, status, response } = event.data.error;
        return yield* endExecution(state, turn, {
          status: "failed",
          failure: makeProviderFailure({
            message: readableProviderErrorMessage(message, status, response?.body),
            code: type,
            class: isUsageLimit(event.data.error) ? "usage_limit" : "provider_error",
            resetAt: claudeUsageLimit(message)?.resetAt ?? null,
          }),
        });
      }
      default:
        return;
    }
  });

  const handleEvent = Effect.fnUntraced(function* (event: OpenCode2Client.OpenCode2StreamEvent) {
    if (event.type === "shell.created") {
      const sessionId = stringField(event.data.info.metadata, "sessionID");
      if (sessionId !== undefined && ownerOf(sessionId) !== undefined) {
        shellInfo.set(event.data.info.id, event.data.info);
        if (shellInfo.size > 128) shellInfo.delete(shellInfo.keys().next().value!);
      }
      return;
    }
    if (event.type === "shell.exited" || event.type === "shell.deleted") {
      const known = shellInfo.get(event.data.id);
      if (known !== undefined)
        shellInfo.set(event.data.id, {
          ...known,
          status: event.type === "shell.deleted" ? "killed" : event.data.status,
          exit: "exit" in event.data ? event.data.exit : undefined,
        });
      const shell = shells.get(event.data.id);
      if (shell === undefined || !shell.running || shell.stopping === true) return;
      if (event.type === "shell.exited")
        yield* readShellOutput(event.data.id, true).pipe(Effect.ignore({ log: true }));
      shell.running = false;
      yield* emitShell(
        event.data.id,
        event.type === "shell.deleted" || event.data.status === "killed"
          ? "interrupted"
          : event.data.exit === 0
            ? "completed"
            : "failed",
        "exit" in event.data ? event.data.exit : undefined,
      );
      shells.delete(event.data.id);
      shellInfo.delete(event.data.id);
      yield* syncRosterAncestors(shell.state);
      return;
    }
    const sessionId = sessionOfEvent(event);
    const cleared = sessionId === undefined ? undefined : clearing.get(sessionId);
    if (cleared !== undefined) {
      if (event.type === "unreadable.execution.ended" || executionEnd(event.type)) {
        return yield* Deferred.succeed(cleared, undefined);
      }
      if (
        event.type === "session.execution.started" ||
        event.type === "unreadable.execution.started"
      ) {
        return;
      }
    }
    if (sessionId !== undefined) {
      if (
        event.type === "session.execution.started" ||
        event.type === "unreadable.execution.started"
      ) {
        // Executions are serial: a second start proves the unsettled run lost its end.
        const state = threads.get(sessionId);
        if (state !== undefined) state.starts += 1;
        if (state?.unsettled === true) {
          if (state.unsettledStarted) state.unsettled = false;
          else state.unsettledStarted = true;
        }
        busy.add(sessionId);
      } else if (event.type === "unreadable.execution.ended" || executionEnd(event.type)) {
        busy.delete(sessionId);
      }
    }
    if (event.type === "session.created" && event.data.parentID !== undefined) {
      const strayCaller = strays.get(event.data.parentID);
      if (strayCaller !== undefined) {
        strays.set(event.data.sessionID, strayCaller);
        return;
      }
      const owner = ownerOf(event.data.parentID);
      if (owner !== undefined) {
        childOwners.set(event.data.sessionID, owner);
        announced.set(event.data.sessionID, event.data);
        holderOf(event.data.parentID)?.wakes.at(-1)?.children.add(event.data.sessionID);
      }
      return;
    }
    const holder = sessionId === undefined ? undefined : holderOf(sessionId);
    const held = holder?.wakes.at(-1);
    if (holder !== undefined && held !== undefined) {
      held.events.push(event);
      if (
        sessionId === holder.sessionId &&
        (event.type === "unreadable.execution.ended" || executionEnd(event.type))
      ) {
        held.running = false;
      }
      return;
    }
    return yield* route(event, sessionId);
  });

  const route = Effect.fnUntraced(function* (
    event: OpenCode2Client.OpenCode2StreamEvent,
    sessionId: string | undefined,
    held = false,
  ) {
    const ended =
      !held && (event.type === "unreadable.execution.ended" || executionEnd(event.type))
        ? threads.get(sessionId ?? "")
        : undefined;
    if (ended?.unsettled === true) {
      ended.unsettled = false;
      return;
    }
    if (event.type === "unreadable.execution.started") {
      const turn = threads.get(event.sessionID)?.active;
      if (turn !== undefined) {
        turn.awaitingStart = false;
        turn.heldEnd = undefined;
        return;
      }
    }
    if (event.type === "unreadable.execution.ended") {
      const state = threads.get(event.sessionID);
      const turn = state?.active;
      if (state === undefined || turn === undefined || turn.awaitingStart) return;
      return yield* endExecution(
        state,
        turn,
        event.executionType === "session.execution.succeeded"
          ? { status: turn.interrupted ? "interrupted" : "completed" }
          : event.executionType === "session.execution.interrupted"
            ? { status: "interrupted" }
            : {
                status: "failed",
                failure: makeProviderFailure({
                  message: "OpenCode ended the turn with an error this version cannot read.",
                  class: "provider_error",
                }),
              },
      );
    }
    if (event.type === "permission.asked") {
      return yield* onAsked({ type: "permission", request: event.data });
    }
    if (event.type === "form.created")
      return yield* onAsked({ type: "form", form: event.data.form });
    if (
      event.type === "permission.replied" ||
      event.type === "form.replied" ||
      event.type === "form.cancelled"
    ) {
      const nativeId = event.type === "permission.replied" ? event.data.requestID : event.data.id;
      const entry = [...pending.values()].find((candidate) => candidate.native.id === nativeId);
      if (entry === undefined || entry.answering) return;
      const answered =
        event.type === "form.replied" ||
        (event.type === "permission.replied" && event.data.reply !== "reject");
      return yield* settleRequest(entry, answered ? "resolved" : "cancelled");
    }
    if (sessionId === undefined) return;
    const state = threads.get(sessionId);
    if (state === undefined) return;
    if (event.type === "rpc.opencode.goal.changed") {
      if (!supportsNativeGoals()) return;
      const goal = yield* decodeGoal(event.data["goal"]).pipe(Effect.result);
      if (goal._tag === "Failure") {
        yield* Effect.logWarning(
          "Could not decode an OpenCode goal update; refreshing its state.",
        );
        return yield* refreshGoal(state);
      }
      yield* updateGoal(state, goal.success);
      if (state.active !== undefined) yield* endIfSettled(state, state.active);
      return;
    }
    if (event.type === "session.model.selected" || event.type === "session.step.started") {
      if (event.type === "session.model.selected") state.model = event.data.model;
      const providerThread = withReportedModel(state.providerThread, event.data.model);
      if (providerThread !== state.providerThread) {
        state.providerThread = { ...providerThread, updatedAt: yield* DateTime.now };
        yield* emitProviderThread(state);
      }
    }
    if (
      event.type === "session.inbox.enqueued" &&
      state.subagent !== undefined &&
      state.active === undefined
    ) {
      state.subagent.queued ??= event.data.inboxID;
    }
    if (event.type === "session.inbox.enqueued" && event.data.item.type === "synthetic") {
      return yield* onReport(state, event.data.inboxID, event.data.item.payload);
    }
    if (event.type === "session.inbox.cancelled" || event.type === "session.inbox.delivered") {
      const report = state.reports.get(event.data.inboxID);
      state.reports.delete(event.data.inboxID);
      const external = state.externalPrompts.get(event.data.inboxID);
      state.externalPrompts.delete(event.data.inboxID);
      const turn = state.active;
      if (turn !== undefined && turn.steers.delete(event.data.inboxID)) {
        turn.settledInbox.add(event.data.inboxID);
        if (event.type === "session.inbox.cancelled") yield* endIfSettled(state, turn);
      } else if (
        event.type === "session.inbox.delivered" &&
        external !== undefined &&
        turn !== undefined
      ) {
        yield* emitExternalPrompt(state, turn, event.data.inboxID, external.text);
      } else if (
        event.type === "session.inbox.delivered" &&
        report !== undefined &&
        turn !== undefined
      ) {
        yield* emitDeliveredReport(state, turn, event.data.inboxID, report.report);
      }
      return;
    }
    // No engine turn existed while a wake held these, so its user items came from another client.
    if (
      event.type === "session.inbox.enqueued" &&
      event.data.item.type === "user" &&
      (state.active === undefined || (held && state.subagent === undefined))
    ) {
      const text = event.data.item.payload.text;
      if (state.subagent !== undefined) state.subagent.prompt ??= text;
      // Simplcode's own prompts can be admitted after a failed submit ended their turn.
      else if (!isOwnPrompt(event.data.inboxID)) {
        state.externalPrompts.set(event.data.inboxID, {
          text,
          leads: !held && state.reports.size === 0,
        });
      }
      return;
    }
    const started =
      event.type === "session.execution.started" || event.type === "unreadable.execution.started";
    if (state.subagent !== undefined && state.active === undefined && started) {
      if ((yield* takeReports(state)).stopped) {
        state.subagent.queued = undefined;
        return;
      }
      return yield* startChildTurn(state);
    }
    const turn = state.active;
    if (turn === undefined) {
      if (started && state.subagent === undefined) return yield* onWake(state);
      return;
    }
    if (turn.awaitingStart) {
      if (event.type === "session.execution.started") turn.awaitingStart = false;
      return;
    }
    return yield* onTurnEvent(state, turn, event);
  });
  return { sessionOfEvent, executionEnd, startCall, onTurnEvent, handleEvent, route };
};

export type OpenCode2SessionEvents = ReturnType<typeof makeOpenCode2SessionEvents>;
