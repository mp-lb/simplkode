import { tickTextContent } from "~/lib/tickTextContent";
import { observeVisibleAnimation } from "../../lib/visibleAnimation";
import { T } from "gt-react";
import { Minimize2Icon } from "lucide-react";
import { type MessagesTimelineRow as TimelineRow } from "./MessagesTimeline.logic";
import { ActivityShimmerOverlay } from "./TimelineRowParts";
import { formatWorkingTimerNow } from "./TimelineWorkGroupRows.logic";

// Modified from T3 Code: only the working row so far. Work groups, the live
// thinking row and their disclosure come in later slices of the feed port.
// Worktree setup is cut (sessions have no worktrees), and the row's own
// `compacting` flag is the only compaction signal until the row context
// (timelineRowContext.ts, which names `TimelineRow`) is ported.

function WorkingTimer({ createdAt }: { createdAt: string }) {
  return (
    <span
      ref={tickTextContent(() => formatWorkingTimerNow(createdAt), true)}
      className="tabular-nums"
    />
  );
}

export function WorkingTimelineRow({ row }: { row: Extract<TimelineRow, { kind: "working" }> }) {
  const compacting = row.compacting === true;
  const shimmer = compacting;
  const label = compacting ? (
    <CompactingLabel createdAt={row.createdAt} />
  ) : row.createdAt ? (
    <T>
      Working for <WorkingTimer createdAt={row.createdAt} />
    </T>
  ) : (
    <T>Working...</T>
  );
  return (
    <div className="border-b border-border/60 pb-2 pt-1">
      <div className="flex h-6 min-w-0 items-baseline gap-2 px-1 text-sm leading-relaxed text-muted-foreground tabular-nums">
        <span
          ref={shimmer ? observeVisibleAnimation : undefined}
          className="relative shrink-0 overflow-hidden whitespace-nowrap"
        >
          {label}
          {shimmer ? <ActivityShimmerOverlay>{label}</ActivityShimmerOverlay> : null}
        </span>
      </div>
    </div>
  );
}

function CompactingLabel({ createdAt }: { createdAt: string | null }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Minimize2Icon aria-hidden="true" className="size-3" />
      {createdAt ? (
        <span>
          <T>
            Compacting for <WorkingTimer createdAt={createdAt} />
          </T>
        </span>
      ) : (
        <T>Compacting…</T>
      )}
    </span>
  );
}
