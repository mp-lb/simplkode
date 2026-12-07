import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import type { SDKResultMessage } from "@anthropic-ai/claude-agent-sdk";
import { customClaudeApiEndpointHost, readClaudeSettingsEnv } from "../../../skills.ts";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../../sessionState.ts";
import {
  claudeRewrittenVersion,
  providerFailureFromResult,
  terminalStatusFromResult,
} from "../../turnResults.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** How a result ends its turn: its status and failure, from usage limits, sign-in, access and the endpoint. */
export const makeClaudeSdkFrameResultOutcomes = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const { adapterOptions, bufferedResultArrivals, fileSystem, path } = ctx;
  type TurnEnd = Parameters<ClaudeSessionSdkMessageFrameContext["finalizeActiveTurn"]>[0];
  const resolveResultOutcome = Effect.fnUntraced(function* (input: {
    readonly liveQuery: ClaudeLiveQueryContext;
    readonly context: ActiveClaudeTurnContext;
    readonly message: SDKResultMessage;
    readonly completedAt: DateTime.Utc;
    readonly interrupted: boolean;
  }) {
    const { liveQuery, context, message, completedAt, interrupted } = input;
    const usageLimited =
      context.authenticationFailureMessage === undefined &&
      (context.rejectedRateLimitTypes.size > 0 ||
        context.latestAssistantRateLimit !== null) &&
      (message.subtype !== "success" ||
        message.api_error_status == null ||
        message.api_error_status === 429) &&
      (message.terminal_reason == null ||
        message.terminal_reason === "api_error" ||
        message.terminal_reason === "blocking_limit");
    // The CLI also labels 403 authentication_failed; show its text because login cannot grant access.
    const permissionDenied =
      message.subtype === "success" && message.api_error_status === 403;
    const rewrittenVersion = claudeRewrittenVersion(message, liveQuery.claudeCodeVersion);
    const endpointHost =
      rewrittenVersion === undefined
        ? undefined
        : customClaudeApiEndpointHost(
            (yield* readClaudeSettingsEnv(
              adapterOptions.settings,
              context.input.runtimePolicy.cwd ?? undefined,
              adapterOptions.environment,
            ).pipe(
              Effect.provideService(FileSystem.FileSystem, fileSystem),
              Effect.provideService(Path.Path, path),
            )).ANTHROPIC_BASE_URL ?? adapterOptions.environment.ANTHROPIC_BASE_URL,
          );
    const rewrittenVersionError =
      endpointHost === undefined
        ? undefined
        : `The custom API endpoint ${endpointHost} reported Claude Code ${rewrittenVersion}, but this session runs Claude Code ${liveQuery.claudeCodeVersion}. Running claude update will not fix this; the endpoint or a proxy behind it rewrote the version.`;
    const failureHint = permissionDenied
      ? message.result
      : (context.authenticationFailureMessage ??
        (usageLimited
          ? "Claude usage limit reached. Send the message again once the limit resets."
          : rewrittenVersionError));
    // Usage-limited /compact reports success; fail it so queued messages wait for the limit to clear.
    const limitedCompaction =
      usageLimited && message.subtype === "success" && message.local_command === "compact"
        ? context.compactionFailure
        : null;
    const resultFailure = interrupted
      ? null
      : limitedCompaction !== null
        ? makeProviderFailure({
            class: "usage_limit",
            message: limitedCompaction.message ?? failureHint,
            code: "compaction_failed",
          })
        : providerFailureFromResult(
            message,
            bufferedResultArrivals.get(message) ?? completedAt,
            failureHint,
            usageLimited,
          );
    const resultResetAt =
      resultFailure?.class === "usage_limit" ? resultFailure.resetAt : null;
    // An untyped rejection without a reset is the gateway's own 429; its text names the reset.
    const resetTimes = Array.from(context.rateLimitResetTimes)
      .filter(
        ([type, time]) => !(type === "unknown" && time === null && resultResetAt != null),
      )
      .map(([, time]) => time);
    const assistantLimit = context.latestAssistantRateLimit;
    if (
      assistantLimit?.type != null &&
      !context.rateLimitResetTimes.has(assistantLimit.type)
    ) {
      resetTimes.push(assistantLimit.resetAt);
    }
    if (resultResetAt != null) {
      resetTimes.push(resultResetAt);
    }
    const resetAt =
      resetTimes.length > 0 && resetTimes.every((time) => time !== null)
        ? resetTimes.reduce((latest, time) => (time! > latest ? time! : latest), "")
        : null;
    const terminalFailure =
      resultFailure?.class === "usage_limit"
        ? { ...resultFailure, resetAt }
        : resultFailure;
    const status = interrupted
      ? "interrupted"
      : limitedCompaction !== null
        ? "failed"
        : terminalStatusFromResult(message, failureHint);
    const outcome: {
      readonly status: TurnEnd["status"];
      readonly terminalFailure: NonNullable<TurnEnd["failure"]> | null;
    } = { status, terminalFailure };
    return outcome;
  });
  return { resolveResultOutcome };
};
