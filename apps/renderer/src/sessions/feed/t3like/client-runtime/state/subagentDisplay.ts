import type { TurnItem } from "@mp-lb/simplcode-contracts";
import { mFallback, msg } from "gt-i18n";
import type { MFunctionType } from "gt-i18n/types";

// Modified from T3 Code: what the timeline's subagent rows show. The hover
// card's metadata (model, project and workspace) and detail preview are cut.

type OrchestrationV2TurnItemStatus = TurnItem["status"];

export function subagentGroupSummary(
  members: ReadonlyArray<{ readonly status: OrchestrationV2TurnItemStatus }>,
  resolve: MFunctionType = mFallback,
) {
  const active = members.some(
    ({ status }) => status === "pending" || status === "running" || status === "waiting",
  );
  return {
    label: active
      ? resolve(
          msg(
            "{count, plural, one {Kicked off {count} subagent} other {Kicked off {count} subagents}}",
            {
              count: members.length,
            },
          ),
        )
      : resolve(
          msg("{count, plural, one {Ran {count} subagent} other {Ran {count} subagents}}", {
            count: members.length,
          }),
        ),
    active,
    failed: members.some(({ status }) => status === "failed"),
  };
}

const SUBAGENT_STATUS_COUNTS = {
  working: msg("{count} working"),
  done: msg("{count} done"),
  failed: msg("{count} failed"),
  stopped: msg("{count} stopped"),
  idle: msg("{count} idle"),
};

export function summarizeSubagentStatuses(
  statuses: ReadonlyArray<OrchestrationV2TurnItemStatus>,
  resolve: MFunctionType = mFallback,
): string {
  const counts = { working: 0, done: 0, failed: 0, stopped: 0, idle: 0 };
  for (const status of statuses) {
    if (status === "pending" || status === "running" || status === "waiting") counts.working += 1;
    else if (status === "completed") counts.done += 1;
    else if (status === "failed") counts.failed += 1;
    else if (status === "idle") counts.idle += 1;
    else counts.stopped += 1;
  }
  return (Object.keys(counts) as Array<keyof typeof counts>)
    .filter((key) => counts[key] > 0)
    .map((key) => resolve(SUBAGENT_STATUS_COUNTS[key], { count: counts[key] }))
    .join(" · ");
}

export function formatSubagentDisplayTitle(title: string): string {
  const displayTitle = title.replace(/^Subagent:\s*/i, "");
  const path = /^\/root\/(?:[^/]+\/)*([^/]+)\/?$/u.exec(displayTitle);
  if (path === null) return displayTitle;

  const name = path[1]!.replace(/[_\s]+/gu, " ").trim();
  return name.replace(/(^|\s)\S/gu, (letter) => letter.toUpperCase()) || displayTitle;
}

export function subagentCardDetail(detail: string | null | undefined): string | null {
  if (!detail || /^Child task ended with status\b/i.test(detail)) return null;
  return (
    detail
      .replace(/!?\[([^\]]+)\]\((?:\\.|[^\\()]|\((?:\\.|[^\\()])*\))*\)/g, "$1")
      .replace(/`/g, "")
      .replace(/^[ \t]*[-*][ \t]+/gm, "")
      .replace(/\s+/g, " ")
      .trim() || null
  );
}
