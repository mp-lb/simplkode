import { T, useGT, Var } from "gt-react";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  Minimize2Icon,
} from "lucide-react";
import { memo, type ReactNode, use, useState } from "react";
import { observeVisibleAnimation } from "../../lib/visibleAnimation";
import { cn } from "~/lib/utils";
import type { PendingApproval } from "../../session-logic";
import { SharedTooltipProvider } from "../ui/shared-tooltip";
import { type MessagesTimelineRow } from "./MessagesTimeline.logic";
import { TimelinePendingApprovalRow } from "./TimelinePendingApprovalRow";
import { AssistantMetaTimelineRow, AssistantTimelineRow } from "./TimelineAssistantRows";
import { ActivityShimmerOverlay, TimelineRowTimestamp } from "./TimelineRowParts";
import { UserMessageRow } from "./TimelineUserMessageRow";
import { V2EventTimelineRow } from "./TimelineV2EventRow";
import { ViewedImagesTimelineRow } from "./TimelineWorkEntryRow";
import {
  LiveWorkEntryTimelineRow,
  ThinkingTimelineRow,
  WorkGroupSection,
  WorkGroupToggleTimelineRow,
  WorkingTimelineRow,
} from "./TimelineWorkGroupRows";
import { WorkLogBlock } from "./WorkLog";
import {
  TimelineRowActivityCtx,
  TimelineRowCtx,
  type TimelineRow,
  type TimelineRowActivityState,
  type TimelineRowSharedState,
  type WorkGroupViewState,
} from "./timelineRowContext";

// Modified from T3 Code: the per-row rendering and the row contexts only. Rows
// render as a plain list inside the session view's own scroll container (T3
// virtualizes them with LegendList, restores and follows the scroll position,
// and adds the minimap, find, citations, the activity announcer, history
// gaps and the list's header and footer). "Load earlier turns" stays, without
// gaps or load errors: the caller re-reads the feed with more history, and the
// browser's scroll anchoring keeps the rows in place. Rows are derived by the caller
// (T3 derives them here). Folds open at once: the feed carries every item, so
// there's no deferred work to load. Worktree setup, proposed plan, HTML render,
// sent message and MCP app rows are cut with their features.

export interface MessagesTimelineHistoryControls {
  readonly hasMoreHistory: boolean;
  readonly loading: boolean;
  readonly onLoadEarlier: () => void;
}

interface MessagesTimelineProps {
  rows: ReadonlyArray<MessagesTimelineRow>;
  pendingApprovals: ReadonlyArray<PendingApproval>;
  isWorking: boolean;
  latestRunId: TimelineRowActivityState["latestRunId"];
  providerStartingLabel: string | null;
  providerStarting: TimelineRowActivityState["providerStarting"];
  isRevertingCheckpoint: boolean;
  shared: Omit<
    TimelineRowSharedState,
    "pendingApprovals" | "workGroupViewState"
  >;
  historyControls?: MessagesTimelineHistoryControls | undefined;
}

export function MessagesTimeline({
  rows,
  pendingApprovals,
  isWorking,
  latestRunId,
  providerStartingLabel,
  providerStarting,
  isRevertingCheckpoint,
  shared,
  historyControls,
}: MessagesTimelineProps) {
  // Which entries of a group are open, kept across a group's remounts.
  const [workGroupViewState] = useState<WorkGroupViewState>(() => ({
    expandedEntries: new Set(),
  }));
  const pendingApprovalsByRequestId = new Map(
    pendingApprovals.map((approval) => [approval.requestId, approval]),
  );
  const sharedState: TimelineRowSharedState = {
    ...shared,
    pendingApprovals: pendingApprovalsByRequestId,
    workGroupViewState,
  };
  const activityState: TimelineRowActivityState = {
    isWorking,
    isCompacting: false,
    providerStartingLabel,
    providerStarting,
    latestRunId,
    isRevertingCheckpoint,
  };
  const matchedApprovalRequestIds = new Set<string>();
  for (const row of pendingApprovals.length > 0 ? rows : []) {
    const entries =
      row.kind === "work" ? row.groupedEntries : row.kind === "work-live" ? [row.entry] : [];
    for (const entry of entries) {
      const item = entry.projectedItem?.item;
      if (item?.type === "approval_request") matchedApprovalRequestIds.add(item.requestId);
    }
  }
  const unmatchedPendingApprovals = pendingApprovals.filter(
    (approval) => !matchedApprovalRequestIds.has(approval.requestId),
  );

  if (rows.length === 0 && unmatchedPendingApprovals.length === 0 && !isWorking) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-muted-foreground">
          <T>Send a message to start the conversation.</T>
        </p>
      </div>
    );
  }

  return (
    <SharedTooltipProvider>
      <TimelineRowActivityCtx value={activityState}>
        {historyControls ? <TimelineHistoryControl {...historyControls} /> : null}
        {rows.map((item) => (
          <TimelineRowCtx key={item.id} value={sharedState}>
            <div className="messages-timeline-row-frame">
              <div className="chat-content-lane overflow-x-clip" data-timeline-root="true">
                <TimelineRowContent row={item} />
              </div>
            </div>
          </TimelineRowCtx>
        ))}
        {unmatchedPendingApprovals.length > 0 ? (
          <TimelineRowCtx value={sharedState}>
            <div className="messages-timeline-row-frame">
              <div className="chat-content-lane overflow-x-clip" data-timeline-root="true">
                <WorkLogBlock>
                  {unmatchedPendingApprovals.map((approval) => (
                    <TimelinePendingApprovalRow key={approval.requestId} approval={approval} />
                  ))}
                </WorkLogBlock>
              </div>
            </div>
          </TimelineRowCtx>
        ) : null}
      </TimelineRowActivityCtx>
    </SharedTooltipProvider>
  );
}

function TimelineHistoryControl(props: MessagesTimelineHistoryControls) {
  const gt = useGT();
  if (!props.hasMoreHistory) {
    return null;
  }
  return (
    // Not a scroll anchor, so loaded turns appear above the rows in view.
    <div className="messages-timeline-row-frame [overflow-anchor:none]">
      <div className="chat-content-lane flex flex-col gap-1.5 pb-2">
        <TimelineHistoryDivider
          disabled={props.loading}
          aria-label={gt("Load earlier turns")}
          onClick={() => props.onLoadEarlier()}
        >
          {props.loading ? gt("Loading earlier turns…") : gt("Load earlier turns")}
        </TimelineHistoryDivider>
      </div>
    </div>
  );
}

function TimelineHistoryDivider({
  children,
  ...props
}: {
  readonly children: ReactNode;
  readonly disabled: boolean;
  readonly onClick: () => void;
  readonly "aria-label"?: string;
}) {
  const rule = "h-px flex-1 bg-border/70";
  return (
    <button
      type="button"
      {...props}
      className="flex w-full cursor-pointer items-center gap-3 py-1.5 text-muted-foreground text-xs hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default"
    >
      <span aria-hidden="true" className={rule} />
      <span className="shrink-0">{children}</span>
      <span aria-hidden="true" className={rule} />
    </button>
  );
}

const TimelineRowContent = memo(function TimelineRowContent({ row }: { row: TimelineRow }) {
  const isExpandedToolGroup = row.kind === "work" && row.isExpandedToolGroup;
  const isSubagentGroup = row.kind === "event" && row.projectedItem.item.type === "subagent";
  const isWorkLogRow =
    row.kind === "work" ||
    row.kind === "work-live" ||
    row.kind === "work-toggle" ||
    row.kind === "thinking";
  const isExpandedToolGroupHeader =
    (row.kind === "work-toggle" || row.kind === "work-live" || row.kind === "thinking") &&
    row.expanded === true;

  return (
    <div
      className={cn(
        isWorkLogRow || isSubagentGroup
          ? undefined
          : row.kind === "turn-fold" || row.kind === "working"
            ? "pb-1.5"
            : row.kind === "message" && row.groupedWithNext
              ? "pb-1"
              : (row.kind === "message" &&
                    row.message.role === "assistant" &&
                    !row.showAssistantMeta) ||
                  row.kind === "event" ||
                  row.kind === "attempt-fold" ||
                  row.kind === "viewed-images"
                ? "pb-2"
                : "pb-4",
        (row.kind === "message" && row.message.role === "assistant") ||
          row.kind === "assistant-meta"
          ? "group/assistant"
          : null,
      )}
      data-timeline-row-id={row.id}
      data-timeline-row-kind={row.kind}
      data-message-id={
        row.kind === "message" || row.kind === "assistant-meta" ? row.message.id : undefined
      }
      data-message-role={row.kind === "message" ? row.message.role : undefined}
    >
      {isWorkLogRow ? (
        <WorkLogBlock
          continues={row.continuesWorkLog}
          layout={
            isExpandedToolGroup
              ? "group-content"
              : isExpandedToolGroupHeader
                ? "group-header"
                : "standalone"
          }
        >
          {row.kind === "work" ? (
            <WorkGroupSection
              anchorKey={row.id}
              groupedEntries={row.groupedEntries}
              isExpandedToolGroup={row.isExpandedToolGroup}
              displayLabel={row.displayLabel}
            />
          ) : null}
          {row.kind === "work-live" ? <LiveWorkEntryTimelineRow row={row} /> : null}
          {row.kind === "work-toggle" ? <WorkGroupToggleTimelineRow row={row} /> : null}
          {row.kind === "thinking" ? <ThinkingTimelineRow row={row} /> : null}
        </WorkLogBlock>
      ) : null}
      {row.kind === "turn-fold" ? <TurnFoldTimelineRow key={row.id} row={row} /> : null}
      {row.kind === "attempt-fold" ? <AttemptFoldTimelineRow row={row} /> : null}
      {row.kind === "context-compaction" ? <ContextCompactionTimelineRow row={row} /> : null}
      {row.kind === "message" && row.message.role === "user" ? <UserMessageRow row={row} /> : null}
      {row.kind === "message" && row.message.role === "assistant" ? (
        <AssistantTimelineRow row={row} />
      ) : null}
      {row.kind === "assistant-meta" ? <AssistantMetaTimelineRow row={row} /> : null}
      {row.kind === "viewed-images" ? <ViewedImagesTimelineRow row={row} /> : null}
      {row.kind === "working" ? <WorkingTimelineRow row={row} /> : null}
      {row.kind === "event" ? <V2EventTimelineRow row={row} /> : null}
    </div>
  );
});

function ContextCompactionTimelineRow({
  row,
}: {
  row: Extract<TimelineRow, { kind: "context-compaction" }>;
}) {
  const gt = useGT();
  const label =
    row.title && row.compacted
      ? row.tokenCounts
        ? gt("{title} {before} → {after} tokens", { title: row.title, ...row.tokenCounts })
        : row.title
      : row.label;
  const content = (
    <span className="flex min-w-0 items-center gap-1.5">
      {row.failed ? (
        <CircleAlertIcon aria-hidden="true" className="size-3 shrink-0" />
      ) : (
        <Minimize2Icon aria-hidden="true" className="size-3" />
      )}
      {row.tokenCounts ? (
        <>
          {row.title ? (
            <T>
              <Var>{row.title}</Var> <Var>{row.tokenCounts.before}</Var>
              <ArrowRightIcon aria-hidden="true" className="size-3" />
              <Var>{row.tokenCounts.after}</Var> tokens
            </T>
          ) : (
            <T>
              Context compacted <Var>{row.tokenCounts.before}</Var>
              <ArrowRightIcon aria-hidden="true" className="size-3" />
              <Var>{row.tokenCounts.after}</Var> tokens
            </T>
          )}
        </>
      ) : (
        label
      )}
      {row.failure ? (
        // oxlint-disable-next-line t3code/no-untranslated-copy -- separator before server-authored failure text
        <span className="min-w-0 truncate opacity-80">&middot; {row.failure}</span>
      ) : null}
    </span>
  );
  return (
    <div
      role="separator"
      aria-label={row.failure ? `${label}: ${row.failure}` : label}
      className={cn(
        "mx-auto flex w-full max-w-(--chat-content-max-width) items-center gap-3 py-1 text-xs",
        row.failed ? "text-destructive" : "text-muted-foreground",
      )}
    >
      <span className={cn("h-px flex-1", row.failed ? "bg-destructive/30" : "bg-border/70")} />
      <span
        ref={row.active ? observeVisibleAnimation : undefined}
        className="relative min-w-0 overflow-hidden"
      >
        {content}
        {row.active ? <ActivityShimmerOverlay>{content}</ActivityShimmerOverlay> : null}
      </span>
      <span className={cn("h-px flex-1", row.failed ? "bg-destructive/30" : "bg-border/70")} />
    </div>
  );
}

function TurnFoldTimelineRow({ row }: { row: Extract<TimelineRow, { kind: "turn-fold" }> }) {
  const ctx = use(TimelineRowCtx);
  const toggle = () => ctx.onToggleTurnFold(row.runId);

  return (
    <div className="group/timeline-row border-b border-border/60 pb-2 pe-0.5 pt-1">
      <div className="relative flex items-center gap-1">
        <button
          type="button"
          aria-expanded={row.expanded}
          data-scroll-anchor-ignore
          onClick={toggle}
          className="flex cursor-pointer select-none items-center gap-1 rounded-none px-1 text-sm leading-relaxed text-muted-foreground tabular-nums transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70"
        >
          <span>{row.label}</span>
          {row.expanded ? (
            <ChevronDownIcon className="size-3.5" />
          ) : (
            <ChevronRightIcon className="size-3.5" />
          )}
        </button>
        <TimelineRowTimestamp
          createdAt={row.createdAt}
          timestampFormat={ctx.timestampFormat}
          className="ms-auto"
        />
      </div>
    </div>
  );
}

function AttemptFoldTimelineRow({ row }: { row: Extract<TimelineRow, { kind: "attempt-fold" }> }) {
  const ctx = use(TimelineRowCtx);
  const toggle = () => ctx.onToggleAttemptFold(row.attemptId);

  return (
    <div>
      <button
        type="button"
        aria-expanded={row.expanded}
        data-scroll-anchor-ignore
        data-superseded-attempt-id={row.attemptId}
        onClick={toggle}
        className="flex w-full cursor-pointer select-none items-center gap-2 rounded-none border border-border/60 bg-muted/20 px-2.5 py-2 text-left transition-colors hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70"
      >
        {row.expanded ? (
          <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground" />
        )}
        <span className="text-xs font-medium text-foreground/80">{row.label}</span>
        <span className="text-2xs text-muted-foreground">
          <T>Cut off by a steer</T>
        </span>
      </button>
    </div>
  );
}
