import * as DateTime from "effect/DateTime";
import type { SDKAssistantMessage } from "@anthropic-ai/claude-agent-sdk";

interface ClaudeCacheCreation {
  readonly ephemeral_1h_input_tokens: number;
  readonly ephemeral_5m_input_tokens: number;
}

function claudePromptCacheTtlMs(
  cacheCreation: ClaudeCacheCreation | null | undefined,
): number | undefined {
  if (!cacheCreation) return undefined;
  if (cacheCreation.ephemeral_1h_input_tokens > 0) return 60 * 60_000;
  if (cacheCreation.ephemeral_5m_input_tokens > 0) return 5 * 60_000;
  return undefined;
}

// Claude caps the window at the model's context, so a setting at or above it never applies.
// Below that, Claude compacts 33,000 tokens short of the window: Claude Code 2.1.305's
// getContextUsage reports a 150,000 window as a 117,000 threshold, for every catalog model.
const CLAUDE_AUTO_COMPACT_RESERVE_TOKENS = 33_000;

// Claude Code's isEnvTruthy.
export function isClaudeEnvTruthy(value: string | undefined): boolean {
  return value !== undefined && ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

export function claudeAutoCompactThreshold(autoCompactWindow: string, maxTokens: number | null) {
  const windowTokens = Number(autoCompactWindow);
  return windowTokens > 0 && (maxTokens === null || windowTokens < maxTokens)
    ? { autoCompactThreshold: windowTokens - CLAUDE_AUTO_COMPACT_RESERVE_TOKENS }
    : {};
}

export function optionalClaudeUsageTokenCount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : undefined;
}

export function claudeMessageInputTokens(usage: {
  readonly input_tokens?: number | null | undefined;
  readonly cache_creation_input_tokens?: number | null | undefined;
  readonly cache_read_input_tokens?: number | null | undefined;
}): number {
  return (
    (optionalClaudeUsageTokenCount(usage.input_tokens) ?? 0) +
    (optionalClaudeUsageTokenCount(usage.cache_creation_input_tokens) ?? 0) +
    (optionalClaudeUsageTokenCount(usage.cache_read_input_tokens) ?? 0)
  );
}

export function claudeProviderTurnTokenUsage(
  usage: {
    readonly iterations?: SDKAssistantMessage["message"]["usage"]["iterations"] | undefined;
    readonly input_tokens?: number | null | undefined;
    readonly cache_creation_input_tokens?: number | null | undefined;
    readonly cache_read_input_tokens?: number | null | undefined;
    readonly cache_creation?: ClaudeCacheCreation | null | undefined;
    readonly output_tokens?: number | null | undefined;
  },
  maxTokens: number | null,
  updatedAt: string,
  autoCompactWindow = "",
  requestedAt?: DateTime.Utc,
) {
  // After an advisor call, the response totals can count the same context twice.
  const sample = usage.iterations?.findLast((iteration) => iteration.type === "message") ?? usage;
  const inputTokens = claudeMessageInputTokens(sample);
  const outputTokens = optionalClaudeUsageTokenCount(sample.output_tokens) ?? 0;
  const cachedInputTokens = optionalClaudeUsageTokenCount(sample.cache_read_input_tokens) ?? 0;
  const promptCacheTtlMs = claudePromptCacheTtlMs(usage.cache_creation);
  // The cache lifetime starts with the request, not when its response ends.
  const promptCacheExpiresAt =
    promptCacheTtlMs === undefined || requestedAt === undefined
      ? undefined
      : DateTime.formatIso(DateTime.add(requestedAt, { milliseconds: promptCacheTtlMs }));
  return {
    usedTokens: inputTokens + outputTokens,
    maxTokens,
    inputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningOutputTokens: 0,
    ...(promptCacheTtlMs === undefined ? {} : { promptCacheTtlMs }),
    ...claudeAutoCompactThreshold(autoCompactWindow, maxTokens),
    ...(promptCacheExpiresAt === undefined ? {} : { promptCacheExpiresAt }),
    updatedAt,
  };
}

export type ClaudeMessageUsage = Parameters<typeof claudeProviderTurnTokenUsage>[0];

// message_delta usage is per-message cumulative; null or absent fields retain message_start values and zeros replace them.
export function mergeClaudeStreamUsage(
  current: ClaudeMessageUsage,
  delta: ClaudeMessageUsage,
): ClaudeMessageUsage {
  return {
    ...current,
    iterations: delta.iterations ?? current.iterations,
    input_tokens:
      optionalClaudeUsageTokenCount(delta.input_tokens) ??
      optionalClaudeUsageTokenCount(current.input_tokens) ??
      0,
    cache_creation_input_tokens:
      optionalClaudeUsageTokenCount(delta.cache_creation_input_tokens) ??
      optionalClaudeUsageTokenCount(current.cache_creation_input_tokens) ??
      null,
    cache_read_input_tokens:
      optionalClaudeUsageTokenCount(delta.cache_read_input_tokens) ??
      optionalClaudeUsageTokenCount(current.cache_read_input_tokens) ??
      null,
    output_tokens:
      optionalClaudeUsageTokenCount(delta.output_tokens) ??
      optionalClaudeUsageTokenCount(current.output_tokens) ??
      0,
  };
}
