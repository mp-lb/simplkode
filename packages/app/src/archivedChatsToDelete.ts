import type { SessionId } from "@mp-lb/simplkode-sessions";
import { isActiveJob } from "./isActiveJob.ts";
import type { Job } from "./Job.ts";
import type { SessionLabels } from "./SessionLabels.ts";

/**
 * The archived chats that deleting archived chats would delete: all of
 * them except those still cleaning up (their worktree job is running or
 * stuck), which are left for the user to sort out first.
 */
export const archivedChatsToDelete = (
  labels: Iterable<SessionLabels>,
  jobs: ReadonlyArray<Job>,
): Array<SessionId> => {
  const cleaning = new Set(
    jobs.flatMap((job) =>
      isActiveJob(job) && job.task.type === "clean_up_worktrees"
        ? [job.task.sessionId]
        : [],
    ),
  );

  return [...labels]
    .filter((l) => l.archived && !cleaning.has(l.id))
    .map((l) => l.id);
};
