import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import {
  claudeAutoModeUnavailableNotice,
  type ClaudeBypassAvailability,
  claudeRuntimeQueryPolicyForRuntimePolicy,
  permissionModeForClaudeRuntimePolicy,
} from "../runtimePolicy.ts";
import { CLAUDE_PROVIDER } from "../constants.ts";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../sessionState.ts";
import { isClaudeProviderContinuationTurn } from "../turnRouting.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionEvents } from "./events.ts";

/** Choosing a turn's permission mode and announcing when Claude falls back from auto mode. */
export const makeClaudeSessionQueryPolicy = (
  ctx: ClaudeSessionInput & ClaudeSessionState & ClaudeSessionEvents,
) => {
  const {
    announcedAutoFallbacks,
    clearedNativeSessions,
    emitProviderEvent,
    idAllocator,
    resolveBypassAvailability,
    resolveItemOrdinal,
  } = ctx;
  // A worktree handoff changes the project settings even within one session.
  let bypassCache: { cwd: string | null; availability: ClaudeBypassAvailability } | null =
    null;
  const queryPolicyForTurn = Effect.fnUntraced(function* (
    turnInput: ProviderAdapter.ProviderAdapterV2TurnInput,
  ) {
    if (
      permissionModeForClaudeRuntimePolicy(turnInput.runtimePolicy) !== "bypassPermissions"
    ) {
      return claudeRuntimeQueryPolicyForRuntimePolicy(turnInput.runtimePolicy);
    }
    const cwd = turnInput.runtimePolicy.cwd;
    if (bypassCache === null || bypassCache.cwd !== cwd) {
      const resolved = yield* resolveBypassAvailability(cwd).pipe(Effect.option);
      if (Option.isNone(resolved)) {
        return claudeRuntimeQueryPolicyForRuntimePolicy(turnInput.runtimePolicy, {
          bypassDisabled: true,
          autoDisabled: false,
        });
      }
      bypassCache = { cwd, availability: resolved.value };
    }
    return claudeRuntimeQueryPolicyForRuntimePolicy(
      turnInput.runtimePolicy,
      bypassCache.availability,
    );
  });
  // Claude says at init whether it runs in auto mode; settings are only one of its reasons.
  const announceAutoFallback = Effect.fnUntraced(function* (
    turn: ActiveClaudeTurnContext,
    live: ClaudeLiveQueryContext,
  ) {
    // A start-up retry runs under another id, and a later turn resumes that one.
    const nativeSessionId =
      clearedNativeSessions.get(live.nativeThreadId) ?? live.nativeThreadId;
    if (
      !live.receivedInit ||
      live.requestedPermissionMode !== "auto" ||
      live.openedPermissionMode === "auto" ||
      turn.nativeThreadId !== live.nativeThreadId ||
      isClaudeProviderContinuationTurn(turn.input) ||
      permissionModeForClaudeRuntimePolicy(turn.input.runtimePolicy) !== "auto" ||
      announcedAutoFallbacks.has(nativeSessionId)
    ) {
      return;
    }
    announcedAutoFallbacks.add(nativeSessionId);
    if (announcedAutoFallbacks.size > 1000) {
      const oldest = announcedAutoFallbacks.values().next().value;
      if (oldest !== undefined) announcedAutoFallbacks.delete(oldest);
    }
    const availability = yield* resolveBypassAvailability(turn.input.runtimePolicy.cwd).pipe(
      Effect.option,
    );
    const notice = claudeAutoModeUnavailableNotice(
      Option.getOrUndefined(availability)?.autoDisabledBy,
    );
    const nativeItemId = `auto-mode-unavailable:${turn.providerTurnId}`;
    const now = yield* DateTime.now;
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: CLAUDE_PROVIDER,
      turnItem: {
        id: idAllocator.derive.turnItemFromProviderItem({
          driver: CLAUDE_PROVIDER,
          nativeItemId,
        }),
        threadId: turn.input.threadId,
        runId: turn.input.runId,
        nodeId: turn.input.rootNodeId,
        providerThreadId: turn.input.providerThread.id,
        providerTurnId: turn.providerTurnId,
        nativeItemRef: {
          driver: CLAUDE_PROVIDER,
          nativeId: nativeItemId,
          strength: "weak",
        },
        parentItemId: null,
        ordinal: yield* resolveItemOrdinal(turn, nativeItemId),
        type: "system_notice",
        status: "completed",
        title: notice,
        message: notice,
        startedAt: now,
        completedAt: now,
        updatedAt: now,
      },
    });
  });
  return { bypassCache, queryPolicyForTurn, announceAutoFallback };
};

export type ClaudeSessionQueryPolicy = ReturnType<typeof makeClaudeSessionQueryPolicy>;
