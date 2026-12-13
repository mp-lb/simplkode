import type { FeedState } from "@mp-lb/simplkode-sessions"
import { derivePendingBackgroundWork } from "@mp-lb/simplkode-shared/enginePendingBackgroundWork"
import * as DateTime from "effect/DateTime"
import type { PendingWait } from "./PendingWait"
import { sleepSeconds } from "./sleepSeconds"

/**
 * The background work a session's agent waits on, other than subagents (the
 * feed shows those). A plain `sleep` is a timer, so it says when it ends.
 */
export function pendingWaits(feed: FeedState): ReadonlyArray<PendingWait> {
  const runs = feed.runs.filter((run) => run.status !== "rolled_back")

  const latestRun = runs.reduce<(typeof runs)[number] | undefined>(
    (latest, run) =>
      latest === undefined || run.ordinal > latest.ordinal ? run : latest,
    undefined
  )

  const tasks = derivePendingBackgroundWork({
    latestRun,
    providerThreads: feed.providerThreads,
    turnItems: feed.visibleTurnItems.map((row) => row.item),
    activeProviderThreadId: feed.thread.activeProviderThreadId,
    runs,
  })

  return tasks.flatMap((task) => {
    if (task.kind === "subagent") return []
    if (task.awaited !== true && task.kind !== "background_task") return []
    const command = task.description ?? task.command ?? "Background work"

    const seconds =
      task.command === undefined ? null : sleepSeconds(task.command)

    const startedAt = feed.visibleTurnItems.find(
      (row) => row.item.id === task.itemId
    )?.item.startedAt

    const wakesAt =
      seconds === null || startedAt == null
        ? null
        : DateTime.toEpochMillis(startedAt) + seconds * 1000

    return [
      {
        kind: "work" as const,
        id: task.taskId,
        command,
        wakesAt,
        needsUserAction: task.needsUserAction,
      },
    ]
  })
}
