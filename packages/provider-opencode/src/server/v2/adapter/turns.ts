import * as Effect from "effect/Effect";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import { SessionMessage } from "@opencode/client/effect";
import type { ProviderThread, ProviderTurn } from "@mp-lb/simplkode-contracts";
import { SKILL_MENTION_PATTERN } from "@mp-lb/simplkode-shared/composerInlineTokens";
import { OPENCODE_PROVIDER } from "../../adapter.ts";
import type { ActiveTurn } from "./sessionState.ts";

export const isContinuation = (turnInput: ProviderAdapter.ProviderAdapterTurnInput) =>
  turnInput.message.createdBy === "agent" && turnInput.message.creationSource === "provider";

export const wakeTurnId = (sessionId: string, attemptId: string) => `${sessionId}:wake:${attemptId}`;

const isWakeTurn = (turn: ProviderTurn) =>
  turn.nativeTurnRef?.nativeId?.includes(":wake:") === true;

// msg_ IDs cannot cross sessions; include session identity because engine IDs repeat across environments.
// Pre-acknowledgement IDs also establish fork/rollback boundaries.
export const turnPromptId = (sessionId: string, attemptId: string) =>
  SessionMessage.ID.make(`msg_simplkode_turn_${sessionId}:${attemptId}`);

export const steerPromptId = (sessionId: string, messageId: string) =>
  SessionMessage.ID.make(`msg_simplkode_steer_${sessionId}:${messageId}`);

// Prompts sent before the rename to simplkode still sit in older sessions as msg_simplcode_….
export const isOwnPrompt = (inboxId: string) =>
  inboxId.startsWith("msg_simplkode_") || inboxId.startsWith("msg_simplcode_");

export const promptOf = (turn: ProviderTurn) => {
  const nativeId = turn.nativeTurnRef?.nativeId;
  return nativeId?.startsWith("msg_") === true ? nativeId : undefined;
};

export const boundaryAfter = (
  turns: ReadonlyArray<ProviderTurn>,
  providerThreadId: ProviderThread["id"],
  kept: ProviderTurn | undefined,
  prompts: ReadonlySet<string>,
) => {
  const later = turns
    .filter(
      (turn) =>
        turn.providerThreadId === providerThreadId &&
        (kept === undefined || turn.ordinal > kept.ordinal),
    )
    .toSorted((left, right) => left.ordinal - right.ordinal);
  if (later.some((turn) => promptOf(turn) === undefined && !isWakeTurn(turn))) {
    return Effect.fail(
      new ProviderAdapter.ProviderAdapterProtocolError({
        driver: OPENCODE_PROVIDER,
        detail:
          "This OpenCode conversation has turns from an earlier simplkode version, so it can't be cut there.",
      }),
    );
  }
  return Effect.succeed(
    later.map(promptOf).find((messageId) => messageId !== undefined && prompts.has(messageId)) ??
      null,
  );
};

// simplkode: no plan mode, so sessions always use OpenCode's build agent.
export const agentFor = (_input: ProviderAdapter.ProviderAdapterTurnInput) => "build";

export const commandOf = (text: string) => {
  const match = /^\/(\S+)(?:\s+([\s\S]*))?$/.exec(text.trim());
  return match === null ? undefined : { name: match[1]!, text: match[2] ?? "" };
};

export const skillMentions = (text: string) => [
  ...new Set([...text.matchAll(SKILL_MENTION_PATTERN)].flatMap((match) => match[2] ?? [])),
];

export const turnTokenUsage = (turn: ActiveTurn, status: ProviderTurn["status"]) => {
  // A step whose start was missed, in a reconnect gap or as an unreadable event, ran on an unreported model.
  const models =
    turn.models.size === 0 || turn.missedEvents || turn.steps > turn.startedSteps
      ? {}
      : { models: [...turn.models] };
  return turn.steps === 0
    ? {
        usageScope: "main_agent" as const,
        usageStatus: "unavailable" as const,
        hasSubagents: turn.usedSubagents,
        ...models,
      }
    : {
        ...models,
        usageScope: "main_agent" as const,
        usageStatus:
          status === "completed" && !turn.missedEvents && turn.steps >= turn.startedSteps
            ? ("complete" as const)
            : ("partial" as const),
        inputTokens: turn.usage.input,
        cachedInputTokens: turn.usage.cached,
        cacheCreationTokens: turn.usage.cacheWrite,
        outputTokens: turn.usage.output,
        reasoningTokens: turn.usage.reasoning,
        hasSubagents: turn.usedSubagents,
      };
};
