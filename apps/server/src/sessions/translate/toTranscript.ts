import { SessionId, type Entry, type Transcript } from "@mp-lb/simplkode-sessions";
import type { ChatAttachment, Subagent, ThreadProjection } from "@mp-lb/simplkode-contracts";
import * as DateTime from "effect/DateTime";
import { derivePendingBackgroundWork } from "@mp-lb/simplkode-shared/enginePendingBackgroundWork";
import { busyStatuses } from "./busyStatuses.ts";
import { runtimeModeToAccess } from "./runtimeModeToAccess.ts";
import { toEntry } from "./toEntry.ts";
import { toLastMessagedAt } from "./toLastMessagedAt.ts";
import { toModelChoice } from "./toModelChoice.ts";
import { toPendingRequests } from "./toPendingRequests.ts";
import { toQueue } from "./toQueue.ts";
import { toSessionLineage } from "./toSessionLineage.ts";
import { toSessionActivity } from "./toSessionActivity.ts";
import { toSubagentSessionStatus } from "./toSubagentSessionStatus.ts";

/**
 * A session's transcript from the engine's thread projection. A harness's own
 * subagent has no runs, so its status comes from `subagentStatus`, the parent's
 * record of its task.
 */
export const toTranscript = (
  projection: ThreadProjection,
  attachmentUrl: (attachment: ChatAttachment) => string,
  subagentStatus: Subagent["status"] | null = null,
): Transcript => {
  const { thread } = projection;
  const requests = toPendingRequests(projection);
  const busyRun = projection.runs.find((run) => busyStatuses.has(run.status));
  // The thread list reports its latest run's status; so does the transcript.
  const latestRun = projection.runs.reduce<(typeof projection.runs)[number] | undefined>(
    (latest, run) => (latest === undefined || run.ordinal > latest.ordinal ? run : latest),
    undefined,
  );

  const entries = projection.visibleTurnItems.flatMap((row): Entry[] => {
    const entry = toEntry(row.item, attachmentUrl);
    return entry === null ? [] : [entry];
  });

  return {
    session: {
      id: SessionId.make(thread.id),
      title: thread.title,
      ...(subagentStatus === null
        ? toSessionActivity(
            busyRun?.status ?? latestRun?.status ?? "idle",
            requests.length > 0,
            derivePendingBackgroundWork({
              latestRun,
              providerThreads: projection.providerThreads,
              turnItems: projection.turnItems,
              activeProviderThreadId: thread.activeProviderThreadId,
              runs: projection.runs,
            }),
          )
        : { status: toSubagentSessionStatus(subagentStatus, requests.length > 0) }),
      model: toModelChoice(thread.modelSelection),
      access: runtimeModeToAccess(thread.runtimeMode),
      ...toSessionLineage(thread),
      // As the thread list reports it: when the latest run finished.
      lastReplyAt: latestRun?.completedAt ? DateTime.formatIso(latestRun.completedAt) : null,
      lastMessagedAt: toLastMessagedAt(projection.messages),
      createdAt: DateTime.formatIso(thread.createdAt),
      updatedAt: DateTime.formatIso(thread.updatedAt),
    },
    entries,
    requests,
    queue: toQueue(projection),
  };
};
