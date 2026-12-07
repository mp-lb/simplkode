import type * as DateTime from "effect/DateTime";
import type * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import type { Event as OpenCodeEvent, Session as OpenCodeSession } from "@opencode-ai/sdk/v2";
import type {
  ProviderInstanceId,
  ProviderRef,
  ProviderThread,
  ProviderTurn,
} from "@mp-lb/simplkode-contracts";
import { protocolError } from "./errors.ts";
import { dateTimeFromEpoch } from "./fields.ts";
import { OPENCODE_PROVIDER } from "./constants.ts";

export function nativeThreadId(providerThread: ProviderThread): string {
  const nativeId = providerThread.nativeThreadRef?.nativeId;
  if (nativeId === null || nativeId === undefined) {
    throw protocolError(`Provider thread ${providerThread.id} has no OpenCode session id`);
  }
  return nativeId;
}

/** Boundaries are exclusive: use the next user message, or omit at head to retain the selected turn. */
export function openCodeBoundaryAfterProviderTurn(
  providerTurns: ReadonlyArray<ProviderTurn>,
  selectedProviderTurnId: ProviderTurn["id"],
): string | undefined {
  const selected = providerTurns.find((turn) => turn.id === selectedProviderTurnId);
  if (selected === undefined) return undefined;
  return providerTurns
    .filter((turn) => turn.ordinal > selected.ordinal)
    .toSorted((left, right) => left.ordinal - right.ordinal)
    .map((turn) => turn.nativeTurnRef?.nativeId)
    .find((nativeId): nativeId is string => nativeId !== null && nativeId !== undefined);
}

export function makeProviderThread(input: {
  readonly idAllocator: IdAllocator.IdAllocator["Service"];
  readonly providerInstanceId: ProviderInstanceId;
  readonly providerSessionId: ProviderThread["providerSessionId"];
  readonly appThreadId: ProviderThread["appThreadId"];
  readonly ownerNodeId?: ProviderThread["ownerNodeId"];
  readonly nativeSession: OpenCodeSession;
  readonly now: DateTime.Utc;
}): ProviderThread {
  const createdAt = dateTimeFromEpoch(input.nativeSession.time.created, input.now);
  return {
    id: input.idAllocator.derive.providerThread({
      driver: OPENCODE_PROVIDER,
      nativeThreadId: input.nativeSession.id,
    }),
    driver: OPENCODE_PROVIDER,
    providerInstanceId: input.providerInstanceId,
    providerSessionId: input.providerSessionId,
    appThreadId: input.appThreadId,
    ownerNodeId: input.ownerNodeId ?? null,
    nativeThreadRef: {
      driver: OPENCODE_PROVIDER,
      nativeId: input.nativeSession.id,
      strength: "strong",
    },
    nativeConversationHeadRef: null,
    status: "idle",
    firstRunOrdinal: null,
    lastRunOrdinal: null,
    handoffIds: [],
    createdAt,
    updatedAt: dateTimeFromEpoch(input.nativeSession.time.updated, input.now),
  };
}

export function providerRef(nativeId: string, strength: "strong" | "weak" = "strong") {
  return {
    driver: OPENCODE_PROVIDER,
    nativeId,
    strength,
  } satisfies ProviderRef;
}

// Events of one session's work; other events update adapter bookkeeping and are never held.
export function sessionWorkEventSessionId(event: OpenCodeEvent): string | undefined {
  switch (event.type) {
    case "message.part.updated":
      return event.properties.part.sessionID;
    case "message.updated":
    case "message.part.delta":
    case "todo.updated":
    case "session.compacted":
    case "session.status":
    case "session.idle":
    case "session.error":
    case "permission.asked":
    case "question.asked":
      return event.properties.sessionID;
    default:
      return undefined;
  }
}
