import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { McpServerStatus as ClaudeMcpServerStatus } from "@anthropic-ai/claude-agent-sdk";
import type { OrchestrationV2ProviderThread } from "@mp-lb/simplcode-contracts";
import { CLAUDE_PROVIDER } from "../constants.ts";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../sessionState.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionEvents } from "./events.ts";

/** The live query of a thread, and announcing MCP servers that need signing in. */
export const makeClaudeSessionMcp = (
  ctx: ClaudeSessionInput & ClaudeSessionState & ClaudeSessionEvents,
) => {
  const {
    announcedMcpSignIns,
    clearedNativeSessions,
    emitProviderEvent,
    idAllocator,
    mcpSignInKey,
    queryContext,
    resolveItemOrdinal,
  } = ctx;
  const liveQueryForThread = Effect.fn("ClaudeAdapterV2.liveQueryForThread")(function* (
    providerThread: OrchestrationV2ProviderThread,
  ) {
    const liveQuery = yield* Ref.get(queryContext);
    const nativeId = providerThread.nativeThreadRef?.nativeId;
    // After /clear the thread carries the new session id; the live query keeps the old one.
    if (
      liveQuery === null ||
      liveQuery.stopping ||
      (liveQuery.nativeThreadId !== nativeId &&
        clearedNativeSessions.get(liveQuery.nativeThreadId) !== nativeId)
    ) {
      return yield* new ProviderAdapter.ProviderAdapterSessionStoppedError({
        driver: CLAUDE_PROVIDER,
      });
    }
    return liveQuery;
  });
  /** Claude reports a server that needs a sign-in only in its status, which settles after start. */
  const announceMcpSignIns = Effect.fn("ClaudeAdapterV2.announceMcpSignIns")(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
  ) {
    if (!liveQuery.checkMcpSignIns) return;
    const statuses = yield* liveQuery.query.mcpServerStatus.pipe(
      Effect.timeoutOrElse({
        duration: "2 seconds",
        orElse: () => Effect.succeed<ReadonlyArray<ClaudeMcpServerStatus>>([]),
      }),
      Effect.orElseSucceed((): ReadonlyArray<ClaudeMcpServerStatus> => []),
    );
    liveQuery.checkMcpSignIns = statuses.some((status) => status.status === "pending");
    for (const status of statuses) {
      const key = mcpSignInKey(liveQuery.nativeThreadId, status.name);
      if (status.status === "connected") announcedMcpSignIns.delete(key);
      // Every claude.ai connector the user never connected reports this too.
      if (status.status !== "needs-auth" || status.scope === "claudeai") continue;
      if (announcedMcpSignIns.has(key)) continue;
      announcedMcpSignIns.add(key);
      const nativeItemId = `mcp-sign-in:${context.providerTurnId}:${status.name}`;
      const now = yield* DateTime.now;
      yield* emitProviderEvent({
        type: "turn_item.updated",
        driver: CLAUDE_PROVIDER,
        turnItem: {
          id: idAllocator.derive.turnItemFromProviderItem({
            driver: CLAUDE_PROVIDER,
            nativeItemId,
          }),
          threadId: context.input.threadId,
          runId: context.input.runId,
          nodeId: context.input.rootNodeId,
          providerThreadId: context.input.providerThread.id,
          providerTurnId: context.providerTurnId,
          nativeItemRef: {
            driver: CLAUDE_PROVIDER,
            nativeId: nativeItemId,
            strength: "weak",
          },
          parentItemId: null,
          ordinal: yield* resolveItemOrdinal(context, nativeItemId),
          type: "system_notice",
          status: "completed",
          title: `MCP server ${status.name} needs a sign-in`,
          message: `The ${status.name} MCP server needs a sign-in before Claude can use it.`,
          mcpSignIn: { server: status.name },
          startedAt: now,
          completedAt: now,
          updatedAt: now,
        },
      });
    }
  });
  return { liveQueryForThread, announceMcpSignIns };
};

export type ClaudeSessionMcp = ReturnType<typeof makeClaudeSessionMcp>;
