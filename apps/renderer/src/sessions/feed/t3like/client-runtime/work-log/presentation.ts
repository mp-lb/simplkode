import {
  isWorkActive as isOrchestrationV2WorkActive,
  type TurnItem as OrchestrationV2TurnItem,
} from "@mp-lb/simplcode-contracts";
import { formatTokens } from "@mp-lb/simplcode-shared/usageFormat";

import { mFallback, msg } from "gt-i18n";
import type { MFunctionType } from "gt-i18n/types";

type CompactionLabelItem = Pick<
  Extract<OrchestrationV2TurnItem, { type: "compaction" }>,
  "status" | "beforeTokenCount" | "afterTokenCount"
>;

export function contextCompactionTokenCounts(
  item: CompactionLabelItem,
): { readonly before: string; readonly after: string } | null {
  if (
    item.status === "running" ||
    item.beforeTokenCount === undefined ||
    item.afterTokenCount === undefined
  ) {
    return null;
  }
  return { before: formatTokens(item.beforeTokenCount), after: formatTokens(item.afterTokenCount) };
}

export function contextCompactionLabel(
  item: CompactionLabelItem,
  resolve: MFunctionType = mFallback,
): string {
  if (item.status === "failed") return resolve(msg("Context compaction failed"));
  if (item.status === "cancelled" || item.status === "interrupted")
    return resolve(msg("Context compaction stopped"));
  if (isOrchestrationV2WorkActive(item.status)) return resolve(msg("Compacting context"));
  const tokens = contextCompactionTokenCounts(item);
  return tokens
    ? resolve(msg("Context compacted {before} → {after} tokens", tokens))
    : resolve(msg("Context compacted"));
}
