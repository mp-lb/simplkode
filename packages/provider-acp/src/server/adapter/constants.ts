import * as Duration from "effect/Duration";

// Grok summaries can trail hydrated tools by over two seconds; shorter waits split the wake.
export const ACP_DEFERRED_FINALIZE_DEBOUNCE: Duration.Input = "3000 millis";

// A model can stay silent this long before the first token of a reply the agent started itself.
export const ACP_OPEN_REPLY_QUIET_LIMIT: Duration.Input = "2 minutes";

export const ACP_BUSY_PROMPT_RETRY_INTERVAL: Duration.Input = "1 second";

// Agents such as omp advertise a loaded session's commands shortly after answering session/load.
export const ACP_LOADED_COMMANDS_WAIT: Duration.Input = "2 seconds";

export const ACP_PROMPT_INACTIVITY_SLICE_MILLIS = 60_000;

export const ACP_HOST_SLEEP_TOLERANCE_MILLIS = 10_000;

/**
 * Emit first chunks and segment-close events immediately; coalesce later chunks into full-text snapshots.
 * This avoids quadratic output; scheduled flushes can run late under host load.
 */
export const ACP_TEXT_FLUSH_INTERVAL: Duration.Input = "50 millis";

// Subagent messages are stored as finished, so they skip the server's paragraph
// throttle and every snapshot is persisted. Match that throttle's 400 ms cadence.
export const ACP_SUBAGENT_TEXT_FLUSH_INTERVAL: Duration.Input = "400 millis";

// Output of the running prompt. Session metadata and unknown updates do not reset its timeout.
export const ACP_PROMPT_ACTIVITY_UPDATES: ReadonlySet<string> = new Set([
  "agent_message",
  "agent_message_chunk",
  "agent_thought",
  "agent_thought_chunk",
  "tool_call",
  "tool_call_update",
  "tool_call_content_chunk",
  "terminal_output_chunk",
  "terminal_update",
  "plan",
  "plan_update",
  "plan_removed",
  "compaction_update",
  "compaction_summary_chunk",
]);

export const STEER_DELIVERY_BOUND = "2 seconds";

export const PROMPT_OUTCOME_CHECK_TIMEOUT = Duration.seconds(5);

/** How long a Stop waits for the agent to confirm before the user is offered Force stop. */
export const ACP_STOP_CONFIRM_TIMEOUT_MS = 10_000;
