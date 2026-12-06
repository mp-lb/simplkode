import type { Job } from "@mp-lb/simplcode-app";
import type { SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import type { JobRunner } from "../jobs/makeJobRunner.ts";
import type { JobsStore } from "../jobs/makeJobs.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";

const isCleanupOf = (id: SessionId) => (job: Job) =>
  job.task.type === "clean_up_worktrees" && job.task.sessionId === id;

/**
 * Archived sessions' worktree cleanups, one job per session: starting one
 * replaces any the session had.
 */
export const makeWorktreeCleanup = (deps: {
  readonly labels: SessionLabelsStore;
  readonly jobs: JobsStore;
  readonly runner: JobRunner;
}) => {
  /** Stops a session's cleanup, as when it's unarchived. */
  const stop = (id: SessionId) =>
    Effect.gen(function* () {
      const jobs = (yield* deps.jobs.current).filter(isCleanupOf(id));
      yield* Effect.forEach(jobs, (job) => deps.runner.remove(job.id), {
        discard: true,
      });
    });

  /**
   * Starts removing an archived session's worktrees; with `force`, ones
   * with changes too. A session with none has nothing to clean up.
   */
  const start = (id: SessionId, force: boolean) =>
    Effect.gen(function* () {
      yield* stop(id);
      const labels = (yield* deps.labels.current).find((l) => l.id === id);
      if (!labels?.archived) return;
      if (!labels.repos.some((repo) => repo.worktree !== null)) return;
      yield* deps.runner.start({
        type: "clean_up_worktrees",
        sessionId: id,
        force,
      });
    });

  return { start, stop };
};

export type WorktreeCleanup = ReturnType<typeof makeWorktreeCleanup>;
