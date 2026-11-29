import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import type { Event as OpenCodeEvent } from "@opencode-ai/sdk/v2";
import { accumulateOpenCodeStepUsage, type OpenCodeStepUsage } from "../tokenUsage.ts";
import { advanceOpenCodePromptAdmission } from "../promptAdmission.ts";
import type { OpenCodeSessionState } from "./state.ts";
import type { OpenCodeSessionEvents } from "./events.ts";
import type { OpenCodeSessionSubagents } from "./subagents.ts";
import type { OpenCodeSessionTurnItems } from "./turnItems.ts";
import type { OpenCodeSessionAdmission } from "./admission.ts";

/** OpenCode's message and part events. */
export const makeOpenCodeSessionMessages = (
  ctx: OpenCodeSessionState
    & OpenCodeSessionEvents
    & OpenCodeSessionSubagents
    & OpenCodeSessionTurnItems
    & OpenCodeSessionAdmission,
) => {
  const {
    commandReceipts,
    createChildTurn,
    emitProviderTurn,
    emitTextPart,
    emitToolPart,
    projectChildUserPart,
    reconcilePromptAdmission,
    threads,
  } = ctx;
  const handleMessageUpdated = Effect.fnUntraced(function* (
    event: Extract<OpenCodeEvent, { type: "message.updated" }>,
  ) {
    const state = threads.get(event.properties.sessionID);
    if (state === undefined) return;
    const message = event.properties.info;
    state.messageRoles.set(message.id, message.role);
    if (message.role === "assistant") {
      const usage = state.activeTurn?.usage;
      if (usage === undefined) return;
      const prior = usage.assistantOwnershipByMessageId.get(message.id);
      const ownership =
        prior !== undefined && prior !== "unknown"
          ? prior
          : !message.parentID
            ? "unknown"
            : usage.promptMessageIds.has(message.parentID)
              ? "owned"
              : "other";
      usage.assistantOwnershipByMessageId.set(message.id, ownership);
      if (ownership !== "unknown") {
        if (ownership === "owned") {
          for (const step of usage.unresolvedStepsByMessageId.get(message.id)?.values() ??
            []) {
            accumulateOpenCodeStepUsage(usage, step);
          }
        }
        usage.unresolvedStepsByMessageId.delete(message.id);
      }
      return;
    }
    const commandReceipt = commandReceipts.get(message.id);
    if (commandReceipt) yield* Deferred.succeed(commandReceipt, undefined);
    const isNewUserMessage = !state.userMessageIds.includes(message.id);
    if (isNewUserMessage) state.userMessageIds.push(message.id);
    let turn = state.activeTurn;
    if (turn === null && state.parentSubagent !== null && isNewUserMessage) {
      turn = yield* createChildTurn(state, message);
    }
    const matchesAdmission =
      turn !== null &&
      (turn.admissionMessageId === null || turn.admissionMessageId === message.id);
    if (turn !== null && matchesAdmission) turn.usage.promptMessageIds.add(message.id);
    if (turn !== null && matchesAdmission && turn.nativeUserMessageId === null) {
      turn.nativeUserMessageId = message.id;
      yield* emitProviderTurn(state, turn, "running", null);
    }
    if (turn !== null && matchesAdmission && turn.admissionPending) {
      if (advanceOpenCodePromptAdmission(turn, "user-message") === "reconcile-idle") {
        yield* reconcilePromptAdmission(state, turn);
      }
    }
  });

  const handlePartUpdated = Effect.fnUntraced(function* (
    event: Extract<OpenCodeEvent, { type: "message.part.updated" }>,
  ) {
    const part = event.properties.part;
    const state = threads.get(part.sessionID);
    const turn = state?.activeTurn;
    if (state === undefined || turn === null || turn === undefined || turn.finalized) return;
    if (part.type === "text" && state.messageRoles.get(part.messageID) === "user") {
      if (!turn.isRoot) yield* projectChildUserPart(state, turn, part);
      return;
    }
    if (part.type === "step-finish") {
      const usage = turn.usage;
      const ownership = usage.assistantOwnershipByMessageId.get(part.messageID);
      if (ownership === "owned") accumulateOpenCodeStepUsage(usage, part);
      else if (
        ownership === "unknown" ||
        (ownership === undefined && !state.messageRoles.has(part.messageID))
      ) {
        const steps =
          usage.unresolvedStepsByMessageId.get(part.messageID) ??
          new Map<string, OpenCodeStepUsage>();
        steps.set(part.id, { id: part.id, tokens: part.tokens });
        usage.unresolvedStepsByMessageId.set(part.messageID, steps);
      }
      return;
    }
    if (part.type === "tool") {
      turn.toolNamesByCallId.set(part.callID, part.tool);
    } else {
      turn.parts.set(part.id, part);
      const ids = turn.partIdsByMessage.get(part.messageID) ?? new Set<string>();
      ids.add(part.id);
      turn.partIdsByMessage.set(part.messageID, ids);
    }
    switch (part.type) {
      case "text":
      case "reasoning":
        yield* emitTextPart(state, turn, part);
        return;
      case "tool":
        yield* emitToolPart(state, turn, part);
        return;
      default:
        return;
    }
  });

  const handlePartDelta = Effect.fnUntraced(function* (
    event: Extract<OpenCodeEvent, { type: "message.part.delta" }>,
  ) {
    if (event.properties.field !== "text") return;
    const state = threads.get(event.properties.sessionID);
    const turn = state?.activeTurn;
    const current = turn?.parts.get(event.properties.partID);
    if (
      state === undefined ||
      turn === null ||
      turn === undefined ||
      current === undefined ||
      (current.type !== "text" && current.type !== "reasoning")
    ) {
      return;
    }
    const updated = { ...current, text: current.text + event.properties.delta };
    turn.parts.set(updated.id, updated);
    yield* emitTextPart(state, turn, updated);
  });

  const handleAssistantCompleted = Effect.fnUntraced(function* (
    event: Extract<OpenCodeEvent, { type: "message.updated" }>,
    admitsPrompt = true,
  ) {
    const message = event.properties.info;
    if (message.role !== "assistant" || message.time.completed === undefined) return;
    const state = threads.get(message.sessionID);
    const turn = state?.activeTurn;
    if (state === undefined || turn === null || turn === undefined) return;
    // Versions may ignore supplied message IDs; completed assistant output admits settlement on idle.
    if (admitsPrompt && !turn.priorWakePromptIds.has(message.parentID ?? "")) {
      advanceOpenCodePromptAdmission(turn, "assistant-completed");
    }
    for (const partId of turn.partIdsByMessage.get(message.id) ?? []) {
      const part = turn.parts.get(partId);
      if (part?.type === "text" || part?.type === "reasoning") {
        yield* emitTextPart(state, turn, part, true);
      }
    }
  });
  return { handleMessageUpdated, handlePartUpdated, handlePartDelta, handleAssistantCompleted };
};

export type OpenCodeSessionMessages = ReturnType<typeof makeOpenCodeSessionMessages>;
