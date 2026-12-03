import { isWorkActive as isOrchestrationV2WorkActive, type Subagent } from "@mp-lb/simplcode-contracts";
import { deriveSubagentElapsedMs } from "@mp-lb/simplcode-shared/orchestrationTiming";
import { msg, useMessages } from "gt-react";
import type { MessageResolver } from "~/i18n/messages";
import { tickTextContent } from "~/lib/tickTextContent";

// Modified from T3 Code: times a subagent from ISO strings, as T3's runtime
// subagents carry them (the rest of subagentRuntime isn't ported).
type RuntimeSubagent = Pick<Subagent, "status"> & {
  readonly startedAt: string | null;
  readonly completedAt: string | null;
};

function formatElapsedSeconds(totalSeconds: number, resolve: MessageResolver): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  if (minutes === 0) {
    return resolve(msg("{seconds}s", { seconds, $context: "elapsed time, seconds" }));
  }
  const hours = Math.floor(minutes / 60);
  if (hours === 0) {
    return resolve(
      msg("{minutes}m {seconds}s", {
        minutes,
        seconds: String(seconds % 60).padStart(2, "0"),
        $context: "elapsed time, minutes and seconds",
      }),
    );
  }
  return resolve(
    msg("{hours}h {minutes}m", {
      hours,
      minutes: String(minutes % 60).padStart(2, "0"),
      $context: "elapsed time, hours and minutes",
    }),
  );
}

function formatCompactElapsedSeconds(totalSeconds: number, resolve: MessageResolver): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  if (seconds < 60)
    return resolve(msg("{seconds}s", { seconds, $context: "elapsed time, seconds" }));
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60)
    return resolve(msg("{minutes}m", { minutes, $context: "elapsed time, minutes" }));
  if (minutes >= 600) {
    return resolve(
      msg("{hours}h", { hours: Math.floor(minutes / 60), $context: "elapsed time, hours" }),
    );
  }
  return resolve(
    msg("{hours}h", { hours: Math.floor(minutes / 6) / 10, $context: "elapsed time, hours" }),
  );
}

export function AgentElapsed({
  agent,
  compact = false,
}: {
  agent: RuntimeSubagent;
  compact?: boolean;
}) {
  const m = useMessages();
  const format = compact ? formatCompactElapsedSeconds : formatElapsedSeconds;
  const live = isOrchestrationV2WorkActive(agent.status);
  const { status, startedAt, completedAt } = agent;
  if (deriveSubagentElapsedMs(agent, 0) === null) {
    return null;
  }
  return (
    <span
      ref={tickTextContent((nowMs) => {
        const elapsedMs = deriveSubagentElapsedMs({ status, startedAt, completedAt }, nowMs);
        return elapsedMs === null ? "" : format(elapsedMs / 1000, m);
      }, live)}
      className="tabular-nums"
    />
  );
}
