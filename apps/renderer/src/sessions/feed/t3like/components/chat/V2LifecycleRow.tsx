import { msg, useGT, useMessages } from "gt-react";
import { AgentElapsed } from "./AgentElapsed";
import { use } from "react";
import { MiddleTruncate } from "../ui/middle-truncate";
import * as DateTime from "effect/DateTime";
import {
  formatSubagentDisplayTitle,
  subagentCardDetail,
} from "~/client-runtime/state/subagentDisplay";
import {
  type EngineNotification as OrchestrationV2Notification,
  type TurnItem as OrchestrationV2TurnItem,
  type ProviderDriverKind,
  type ThreadId,
  type NodeId,
} from "@mp-lb/simplcode-contracts";
import type { TimestampFormat } from "../../timestampFormat";
import { BotIcon, ChevronRightIcon, CircleStopIcon, EraserIcon } from "lucide-react";
import { formatShortTimestamp } from "../../timestampFormat";
import { cn } from "~/lib/utils";
import { DriverIcon } from "../../providers/DriverIcon";
import { TimelineSystemDivider } from "./TimelineSystemDivider";
import { subagentResumedSince } from "./V2LifecycleRow.logic";
import { TimelineRowCtx, type TimelineSubagent } from "./timelineRowContext";

// Modified from T3 Code: run interrupts, subagents and fresh sessions.
// Subagents read their live state from the feed's turn items (T3 reads its
// thread projection), show Simplcode's provider logos, and open their session
// with a click (T3 also opens them beside the chat or in a linked
// environment, and shows a hover card). Handoffs, forks, created threads and
// model switch rows are cut.

export function V2LifecycleRow(props: {
  readonly item: OrchestrationV2TurnItem;
  readonly onOpenThread: (threadId: ThreadId) => void;
}) {
  const { item } = props;
  const gt = useGT();
  if (item.type === "run_interrupt_result") {
    return (
      <TimelineSystemDivider
        label={gt("Run interrupted")}
        detail={item.message}
        icon={CircleStopIcon}
        wrapDetail
      />
    );
  }
  if (item.type === "subagent") {
    return (
      <SubagentTimelineLink
        subagentId={item.subagentId}
        status={item.status}
        driver={item.driver}
        title={formatSubagentDisplayTitle(item.title ?? gt("Subagent"))}
        result={item.result}
        progress={item.progress}
        startedAt={item.startedAt}
        completedAt={item.completedAt}
        threadId={item.childThreadId}
        onOpenThread={props.onOpenThread}
      />
    );
  }
  return null;
}

const STATUS_VISUALS: Record<
  OrchestrationV2TurnItem["status"],
  { dotClass: string; label: string }
> = {
  pending: { dotClass: "bg-info", label: msg("Queued", { $context: "subagent status" }) },
  running: { dotClass: "bg-info", label: msg("Running", { $context: "subagent status" }) },
  waiting: { dotClass: "bg-info", label: msg("Waiting", { $context: "subagent status" }) },
  idle: {
    dotClass: "bg-muted-foreground/50",
    label: msg("Idle · resumable", { $context: "subagent status" }),
  },
  completed: { dotClass: "bg-success", label: msg("Completed", { $context: "subagent status" }) },
  failed: { dotClass: "bg-destructive", label: msg("Failed", { $context: "subagent status" }) },
  cancelled: {
    dotClass: "bg-muted-foreground/60",
    label: msg("Stopped", { $context: "subagent status" }),
  },
  interrupted: {
    dotClass: "bg-muted-foreground/60",
    label: msg("Stopped", { $context: "subagent status" }),
  },
};

function subagentStatusVisual(status: OrchestrationV2TurnItem["status"]) {
  return STATUS_VISUALS[status];
}

const SETTLED_SUBAGENT_STATUSES = new Set<OrchestrationV2TurnItem["status"]>([
  "completed",
  "failed",
  "cancelled",
  "interrupted",
]);

function isoOrNull(value: DateTime.Utc | null | undefined): string | null {
  return value ? DateTime.formatIso(value) : null;
}

export function SubagentElapsed({ agent }: { agent: Parameters<typeof AgentElapsed>[0]["agent"] }) {
  return <AgentElapsed agent={agent} />;
}

export function SubagentAvatar({
  driver,
  status,
  className,
}: {
  driver?: ProviderDriverKind | undefined;
  status?: OrchestrationV2TurnItem["status"] | undefined;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex size-6 shrink-0 items-center justify-center rounded-none border border-border/70 bg-muted ring-2 ring-background",
        className,
      )}
    >
      {driver ? (
        <DriverIcon driver={driver} className="size-3.5" />
      ) : (
        <BotIcon className="size-3.5 text-muted-foreground" />
      )}
      {status ? (
        <span
          className={cn(
            "absolute -right-px -bottom-px size-2 rounded-none ring-2 ring-background",
            subagentStatusVisual(status).dotClass,
          )}
        />
      ) : null}
    </span>
  );
}

const NOTIFICATION_OUTCOME_STATUS: Record<
  OrchestrationV2Notification["outcome"],
  OrchestrationV2TurnItem["status"] | null
> = {
  completed: "completed",
  failed: "failed",
  cancelled: "cancelled",
  updated: null,
  unknown: null,
};

const NOTIFICATION_OUTCOME_LABEL: Record<OrchestrationV2Notification["outcome"], string> = {
  completed: msg("Finished", { $context: "subagent task outcome" }),
  failed: msg("Failed", { $context: "subagent task outcome" }),
  cancelled: msg("Stopped", { $context: "subagent task outcome" }),
  updated: msg("Updated", { $context: "subagent task outcome" }),
  unknown: msg("Finished", { $context: "subagent task outcome" }),
};

export function SubagentNotificationLink(props: {
  readonly childThreadId: ThreadId;
  readonly taskIds?: ReadonlyArray<NodeId> | undefined;
  readonly outcome: OrchestrationV2Notification["outcome"];
  readonly createdAt: string;
  readonly timestampFormat: TimestampFormat;
  readonly onOpenThread: (threadId: ThreadId) => void;
  readonly fallback: React.ReactNode;
}) {
  const gt = useGT();
  const m = useMessages();
  const { subagents } = use(TimelineRowCtx);
  // Follow-up tasks share a child conversation; this notice reports a particular task result.
  const agent =
    subagents.find((agent) =>
      props.taskIds === undefined
        ? agent.childThreadId === props.childThreadId
        : props.taskIds.includes(agent.subagentId),
    ) ?? null;
  if (agent === null) return props.fallback;
  const resumed =
    NOTIFICATION_OUTCOME_STATUS[props.outcome] !== null &&
    subagentResumedSince(agent, props.createdAt);
  return (
    <SubagentTimelineLink
      subagentId={agent.subagentId}
      status={agent.status}
      driver={agent.driver}
      title={formatSubagentDisplayTitle(agent.title ?? gt("Subagent"))}
      result={agent.result}
      progress={agent.progress}
      startedAt={agent.startedAt}
      completedAt={agent.completedAt}
      threadId={props.childThreadId}
      onOpenThread={props.onOpenThread}
      {...(resumed
        ? {}
        : {
            event: {
              status: NOTIFICATION_OUTCOME_STATUS[props.outcome],
              label: m(NOTIFICATION_OUTCOME_LABEL[props.outcome]),
              timestamp: formatShortTimestamp(props.createdAt, props.timestampFormat),
            },
          })}
    />
  );
}

function SubagentTimelineLink(props: {
  readonly subagentId: NodeId;
  readonly driver: ProviderDriverKind;
  readonly title: string;
  readonly result: string | null;
  readonly progress: string | undefined;
  readonly status: OrchestrationV2TurnItem["status"];
  readonly startedAt: DateTime.Utc | null;
  readonly completedAt: DateTime.Utc | null;
  readonly threadId: ThreadId | null;
  readonly onOpenThread: (threadId: ThreadId) => void;
  readonly event?: {
    readonly status: OrchestrationV2TurnItem["status"] | null;
    readonly label: string;
    readonly timestamp: string;
  };
}) {
  const { subagents } = use(TimelineRowCtx);
  const agent: TimelineSubagent | null =
    subagents.find((agent) => agent.subagentId === props.subagentId) ?? null;
  const gt = useGT();
  const m = useMessages();
  const threadId = props.threadId;
  const open = threadId !== null ? () => props.onOpenThread(threadId) : null;
  const liveStatus = agent?.status ?? props.status;
  const status = props.event ? props.event.status : liveStatus;
  const statusLabel = props.event?.label ?? m(subagentStatusVisual(liveStatus).label);
  const result = (agent?.result ?? props.result)?.trim();
  const progress = (agent?.progress ?? props.progress)?.trim();
  const settled = SETTLED_SUBAGENT_STATUSES.has(status ?? liveStatus);
  const rawDetail = settled ? result || progress : progress || result;
  const detail = subagentCardDetail(rawDetail);
  const failed = status === "failed";
  const timing = {
    status: liveStatus,
    startedAt: isoOrNull(agent?.startedAt ?? props.startedAt),
    completedAt: isoOrNull(agent?.completedAt ?? props.completedAt),
  };
  const content = (
    <>
      <SubagentAvatar driver={props.driver} status={status ?? undefined} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 truncate text-xs font-medium text-foreground">
            {props.title}
          </span>
        </span>
        <span
          className={cn(
            "block text-2xs leading-relaxed",
            failed ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {detail === null ? (
            statusLabel
          ) : detail.includes("/") && !detail.includes(" ") ? (
            <MiddleTruncate value={detail} showTitle={false} className="flex" />
          ) : (
            <span className="block truncate">{detail}</span>
          )}
        </span>
      </span>
      {detail !== null && (props.event !== undefined || status !== "completed") ? (
        <span
          className={cn("shrink-0 text-xs", failed ? "text-destructive" : "text-muted-foreground")}
        >
          {statusLabel}
        </span>
      ) : null}
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {props.event ? props.event.timestamp : <SubagentElapsed agent={timing} />}
      </span>
      {open !== null ? (
        <ChevronRightIcon
          aria-hidden
          className="size-3.5 shrink-0 text-muted-foreground/60 transition-colors group-hover/subagent:text-foreground"
        />
      ) : null}
    </>
  );
  const className =
    "group/subagent flex w-full min-w-0 items-center gap-2.5 rounded-none px-2 py-1.5 text-left";
  return open === null ? (
    <div data-v2-item-type="subagent" aria-description={statusLabel} className={className}>
      {content}
    </div>
  ) : (
    <button
      type="button"
      data-v2-item-type="subagent"
      aria-label={gt("Open {title}", { title: props.title })}
      aria-description={statusLabel}
      onClick={open}
      className={cn(
        className,
        "cursor-pointer transition-colors hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70",
      )}
    >
      {content}
    </button>
  );
}

/** Marks where `/clear` or an automation started a new provider session in this thread. */
export function FreshSessionRow() {
  const gt = useGT();
  return <TimelineSystemDivider label={gt("New session")} icon={EraserIcon} />;
}
