import type { TurnItem as OrchestrationV2TurnItem } from "@mp-lb/simplkode-contracts";
import { isWorkActive as isOrchestrationV2WorkActive } from "@mp-lb/simplkode-contracts";
import { mFallback, msg } from "gt-i18n";
import type { MFunctionType } from "gt-i18n/types";

// Modified from T3 Code: only what the timeline rows read. Runtime subagent
// summaries, workflow groups and the workflow opening come with the rows that
// show them.

export function isLiveSubagentTurnItem(item: OrchestrationV2TurnItem): boolean {
  return item.type === "subagent" && isOrchestrationV2WorkActive(item.status);
}

export function waitingOnSubagentsLabel(count: number, resolve: MFunctionType = mFallback): string {
  return resolve(
    msg("{count, plural, =1 {Waiting on a subagent} other {Waiting on {count} subagents}}", {
      count,
    }),
  );
}
