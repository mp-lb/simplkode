import * as Effect from "effect/Effect";
import type { ProviderSessionId } from "@mp-lb/simplkode-contracts";
import {
  sessionsReleasedByFreshContext,
  uniqueSessions,
} from "../../providerSessions/providerThreadSelection.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { QueuedProviderPlan, QueuedRunStartTarget } from "./queuedRunStartTypes.ts";

/**
 * Choosing the provider sessions a queued start detaches: those its switch or fresh context
 * releases, except ones still running background work. Holds the queue (returning nothing)
 * when a restart would resume a busy session.
 */
export const makeReleaseSwitchedSessions = (ctx: OrchestratorContext) => {
  const { sessionHasBackgroundWork, writeSystemEvents } = ctx;
  const releaseSwitchedSessions = Effect.fnUntraced(function* (
    { threadId, projection, queuedRun, now }: QueuedRunStartTarget,
    { freshContext, activeProviderThread, switchPlan }: QueuedProviderPlan,
  ) {
    const releasableSessions = uniqueSessions([
      ...projection.providerSessions.filter(
        (session) =>
          switchPlan?.releaseProviderSessionIds.includes(session.id) &&
          session.status !== "stopped" &&
          session.status !== "error",
      ),
      ...(freshContext ? sessionsReleasedByFreshContext(projection, activeProviderThread) : []),
    ]);
    const busySessionIds = new Set<ProviderSessionId>();
    for (const session of releasableSessions) {
      if (yield* sessionHasBackgroundWork(session, projection.providerThreads)) {
        busySessionIds.add(session.id);
      }
    }
    // Nobody waits on a queued start to refuse it. A handoff runs in its own session, so a
    // busy one stays up; a restart resumes the busy session's native thread, so wait instead.
    // A fresh run resumes nothing, so it never waits.
    if (
      busySessionIds.size > 0 &&
      !freshContext &&
      switchPlan?.transition.type === "restart_and_resume"
    ) {
      yield* Effect.logInfo(
        "Holding the queue: the replaced provider session still runs background work",
        { threadId, runId: queuedRun.id, providerSessionIds: Array.from(busySessionIds) },
      );
      yield* writeSystemEvents(
        projection.runs
          .filter((run) => run.status === "queued")
          .map((run) => ({
            type: "run.updated" as const,
            threadId,
            runId: run.id,
            providerInstanceId: run.providerInstanceId,
            occurredAt: now,
            payload: { ...run, queueHeld: true },
          })),
      );
      return;
    }
    const sessionsToDetach = releasableSessions.filter(
      (session) => !busySessionIds.has(session.id),
    );
    return sessionsToDetach;
  });
  return { releaseSwitchedSessions };
};
