import type { ProviderTurn } from "@mp-lb/simplkode-contracts";
import * as DateTime from "effect/DateTime";
import type { UsageTurn } from "./UsageTurn.ts";

/**
 * The ledger's row for a finished provider turn, or null while it has no
 * usage to count. Only the main agent's tokens count: Claude's `otherUsage`
 * (native subagents and compaction) sometimes holds its process's whole
 * ledger rather than the turn's share (see
 * docs/tech-debt/claude-other-usage.md), so it's left out.
 */
export const toUsageTurn = (
  turn: ProviderTurn,
  provider: string,
): UsageTurn | null => {
  const usage = turn.turnTokenUsage;
  if (!usage || usage.localCommand || turn.completedAt === null) return null;
  const inputTokens = usage.inputTokens ?? 0;
  const outputTokens = usage.outputTokens ?? 0;
  if (inputTokens === 0 && outputTokens === 0) return null;
  return {
    providerTurnId: turn.id,
    provider,
    model: turn.model ?? usage.models?.[0] ?? "unknown",
    completedAt: DateTime.formatIso(turn.completedAt),
    inputTokens,
    cachedInputTokens: usage.cachedInputTokens ?? 0,
    outputTokens,
  };
};
