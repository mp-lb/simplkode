import type { ThreadRunSummary } from "~/client-runtime/state/models";
import type { RuntimeRequestId } from "@mp-lb/simplkode-contracts";
import {
  type MessageId,
  type RunAttemptId,
  type RunId,
  type ThreadId,
  type TurnItem as OrchestrationV2TurnItem,
} from "@mp-lb/simplkode-contracts";
import { createContext } from "react";
import type { PendingApproval } from "../../session-logic";
import { type MessagesTimelineRow } from "./MessagesTimeline.logic";
import { type TimestampFormat } from "../../timestampFormat";
import type { SecretRequestAnswer } from "./SecretRequestCard";

// Modified from T3 Code: what simplkode's feed has. Environments, diffs, side
// threads, worktrees, citations, forks, artifact templates, HTML
// renders, MCP apps, find, guest views, terminals, image previews and the
// virtualized list's scroll anchors are cut; replies go to the session's
// composer, the live subagents come from the feed's turn items, and secret
// cards answer through the session's answerSecret call.

/** A subagent as the timeline reads it: the projected turn item. */
export type TimelineSubagent = Extract<OrchestrationV2TurnItem, { type: "subagent" }>;

export interface TimelineRowSharedState {
  pendingApprovals: ReadonlyMap<RuntimeRequestId, PendingApproval>;
  /** Absent hides "Reply". */
  onReplyToResponse: ((text: string) => void) | undefined;
  timestampFormat: TimestampFormat;
  routeThreadKey: string;
  threadId: ThreadId;
  markdownCwd: string | undefined;
  resolvedTheme: "light" | "dark";
  workspaceRoot: string | undefined;
  /** The thread's subagents, newest state first found by id. */
  subagents: ReadonlyArray<TimelineSubagent>;
  onOpenThread: (threadId: ThreadId) => void;
  onAnswerSecret: SecretRequestAnswer;
  /** Absent hides "Edit from here". */
  onRevertToTurnCount: ((targetTurnCount: number, messageId: MessageId) => void) | undefined;
  onToggleTurnFold: (runId: RunId) => void;
  onToggleAttemptFold: (attemptId: RunAttemptId) => void;
  onToggleWorkGroup: (groupId: string, anchorKey: string) => void;
  workGroupViewState: WorkGroupViewState;
}

export interface TimelineRowActivityState {
  isWorking: boolean;
  isCompacting: boolean;
  providerStartingLabel: string | null;
  providerStarting: NonNullable<ThreadRunSummary["providerStarting"]> | null;
  latestRunId: RunId | null;
  isRevertingCheckpoint: boolean;
}

export const TimelineRowCtx = createContext<TimelineRowSharedState>(null!);

export const TimelineRowActivityCtx = createContext<TimelineRowActivityState>(null!);

export interface WorkGroupViewState {
  expandedEntries: Set<string>;
}

export const WorkGroupViewCtx = createContext<{
  state: WorkGroupViewState;
} | null>(null);

export type TimelineWorkEntry = Extract<
  MessagesTimelineRow,
  { kind: "work" }
>["groupedEntries"][number];

export type TimelineRow = MessagesTimelineRow;
