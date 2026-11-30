import type { ClaudeSessionInput } from "../../adapterContext.ts";
import type { ClaudeSessionState } from "../state.ts";
import type { ClaudeSessionMonitors } from "../monitors.ts";
import type { ClaudeSessionEvents } from "../events.ts";
import type { ClaudeSessionWakeReports } from "../wakeReports.ts";
import type { ClaudeSessionBackgroundTasks } from "../backgroundTasks.ts";
import type { ClaudeSessionRetries } from "../retries.ts";
import type { ClaudeSessionToolCalls } from "../toolCalls.ts";
import type { ClaudeSessionSubagentTranscripts } from "../subagentTranscripts.ts";
import type { ClaudeSessionWorkflow } from "../workflow.ts";
import type { ClaudeSessionSubagents } from "../subagents.ts";
import type { ClaudeSessionAssistantText } from "../assistantText.ts";
import type { ClaudeSessionTurns } from "../turns.ts";
import type { ClaudeSessionWatchdogs } from "../watchdogs.ts";
import type { ClaudeSessionGoals } from "../goals.ts";
import type { ClaudeSessionPlans } from "../plans.ts";
import type { ClaudeSessionToolCallStarts } from "../toolCallStarts.ts";
import type { ClaudeSessionMcp } from "../mcp.ts";
import type { ClaudeSessionWakes } from "../wakes.ts";
import type { ClaudeSessionRoster } from "../roster.ts";

/** What the SDK message handler and its steps take: the session input and the factories before it. */
export type ClaudeSessionSdkMessageFrameContext = ClaudeSessionInput
  & ClaudeSessionState
  & ClaudeSessionMonitors
  & ClaudeSessionEvents
  & ClaudeSessionWakeReports
  & ClaudeSessionBackgroundTasks
  & ClaudeSessionRetries
  & ClaudeSessionToolCalls
  & ClaudeSessionSubagentTranscripts
  & ClaudeSessionWorkflow
  & ClaudeSessionSubagents
  & ClaudeSessionAssistantText
  & ClaudeSessionTurns
  & ClaudeSessionWatchdogs
  & ClaudeSessionGoals
  & ClaudeSessionPlans
  & ClaudeSessionToolCallStarts
  & ClaudeSessionMcp
  & ClaudeSessionWakes
  & ClaudeSessionRoster;
