import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { Part as OpenCodePart, Session as OpenCodeSession } from "@opencode-ai/sdk/v2";
import type { AppThread, ConversationMessage, ProviderThread } from "@mp-lb/simplcode-contracts";
import { OPENCODE_PROVIDER } from "../constants.ts";
import type { OpenCodeThreadState } from "../sessionState.ts";
import { unwrapData } from "../errors.ts";
import { nativeThreadId, providerRef } from "../threads.ts";
import { dateTimeFromEpoch } from "../fields.ts";
import {
  openCodeChildPermissionRules,
  openCodePermissionRules,
  permissionRuleEquals,
} from "../permissions.ts";
import type { OpenCodeSessionInput } from "../adapterContext.ts";
import type { OpenCodeSessionConnection } from "./connection.ts";
import type { OpenCodeSessionState } from "./state.ts";
import type { OpenCodeSessionEvents } from "./events.ts";

/** Native sessions: registering them, their permission rules and snapshots. */
export const makeOpenCodeSessionThreads = (
  ctx: OpenCodeSessionInput
    & OpenCodeSessionConnection
    & OpenCodeSessionState
    & OpenCodeSessionEvents,
) => {
  const { client, idAllocator, input, sdkCall, subagentsByChildSessionId, threads } = ctx;
  const registerThread = (
    nativeSession: OpenCodeSession,
    providerThread: ProviderThread,
    appThread: AppThread | null,
  ): OpenCodeThreadState => {
    const existing = threads.get(nativeSession.id);
    if (existing !== undefined) {
      existing.providerThread = providerThread;
      if (appThread !== null) existing.appThread = appThread;
      if (nativeSession.permission !== undefined)
        existing.permission = nativeSession.permission;
      return existing;
    }
    const parentSubagent = subagentsByChildSessionId.get(nativeSession.id) ?? null;
    const state: OpenCodeThreadState = {
      nativeSessionId: nativeSession.id,
      providerThread,
      appThread,
      activeTurn: null,
      providerTurns: new Map(),
      runtimeRequests: new Map(),
      messageRoles: new Map(),
      userMessageIds: [],
      parentSubagent,
      nextChildTurnOrdinal: 1,
      nextAdmissionGeneration: 1,
      wake: null,
      lifecyclePermit: Semaphore.makeUnsafe(1),
      permission: nativeSession.permission ?? [],
      inheritedPermission: parentSubagent?.parentState.permission ?? [],
    };
    threads.set(nativeSession.id, state);
    return state;
  };

  // OpenCode copies parent rules into a child only at creation, so children are updated here too.
  const applyPermissionRules = Effect.fnUntraced(function* (
    state: OpenCodeThreadState,
    policy: ProviderAdapter.ProviderAdapterRuntimePolicy,
  ) {
    const parentRules = openCodePermissionRules(policy);
    const pending = [state];
    for (let target = pending.pop(); target !== undefined; target = pending.pop()) {
      const previous = target.permission;
      const permission =
        target.parentSubagent === null
          ? parentRules
          : openCodeChildPermissionRules(policy, previous, target.inheritedPermission);
      if (
        permission.length !== previous.length ||
        !permission.every((rule, index) => permissionRuleEquals(rule, previous[index]!))
      ) {
        const sessionID = target.nativeSessionId;
        yield* sdkCall("session.update", { sessionID, permission }, () =>
          client.session.update({ sessionID, permission }),
        );
        target.permission = permission;
      }
      if (target.parentSubagent !== null) target.inheritedPermission = parentRules;
      for (const child of threads.values()) {
        if (child.parentSubagent?.parentState === target) pending.push(child);
      }
    }
  });

  const readSnapshot = Effect.fnUntraced(function* (
    providerThread: ProviderThread,
  ) {
    const sessionId = nativeThreadId(providerThread);
    const sessionResponse = yield* sdkCall("session.get", { sessionID: sessionId }, () =>
      client.session.get({ sessionID: sessionId }),
    );
    const nativeSession = unwrapData("session.get", sessionResponse);
    const response = yield* sdkCall("session.messages", { sessionID: sessionId }, () =>
      client.session.messages({ sessionID: sessionId }),
    );
    const nativeMessages = [];
    for (const entry of unwrapData("session.messages", response)) {
      // Reverted records remain in messages; stop at the revert marker to avoid resurrecting work.
      if (entry.info.id === nativeSession.revert?.messageID) break;
      nativeMessages.push(entry);
    }
    const state = threads.get(sessionId);
    const snapshotNow = yield* DateTime.now;
    const messages: Array<ConversationMessage> = nativeMessages.flatMap(
      ({ info, parts }) => {
        const text = parts
          .filter(
            (part): part is Extract<OpenCodePart, { type: "text" }> => part.type === "text",
          )
          .filter((part) => part.ignored !== true && part.synthetic !== true)
          .map((part) => part.text)
          .join("\n");
        if (text.length === 0) return [];
        const createdAt = dateTimeFromEpoch(info.time.created, snapshotNow);
        return [
          {
            createdBy: info.role === "user" ? "user" : "agent",
            creationSource: "provider",
            id: idAllocator.derive.messageFromProviderItem({
              driver: OPENCODE_PROVIDER,
              nativeItemId: info.id,
            }),
            threadId: providerThread.appThreadId ?? input.threadId,
            runId: null,
            nodeId: null,
            role: info.role,
            text,
            attachments: [],
            streaming: false,
            createdAt,
            updatedAt:
              info.role === "assistant"
                ? dateTimeFromEpoch(info.time.completed, createdAt)
                : createdAt,
          },
        ];
      },
    );
    const lastUser = nativeMessages.findLast(({ info }) => info.role === "user")?.info.id;
    return {
      providerThread: {
        ...providerThread,
        providerSessionId: input.providerSessionId,
        nativeConversationHeadRef:
          lastUser === undefined ? null : providerRef(lastUser, "weak"),
        status: "idle" as const,
        updatedAt: snapshotNow,
      },
      messages,
      runtimeRequests: state === undefined ? [] : [...state.runtimeRequests.values()],
      providerPayload: nativeMessages,
    };
  });
  return { registerThread, applyPermissionRules, readSnapshot };
};

export type OpenCodeSessionThreads = ReturnType<typeof makeOpenCodeSessionThreads>;
