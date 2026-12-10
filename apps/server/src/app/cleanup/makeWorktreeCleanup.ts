import type { Job, SessionRepo } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { JobRunner } from "../jobs/makeJobRunner.ts";
import type { JobsStore } from "../jobs/makeJobs.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";

const isCleanupOf = (id: SessionId) => (job: Job) =>
  job.task.type === "clean_up_worktrees" && job.task.sessionId === id;

/**
 * Worktree cleanups: archived sessions', one job per session (starting one
 * replaces any the session had), and deleted drafts', each job carrying
 * the worktrees it removes.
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

  /**
   * Starts removing worktrees a draft held, as once it's deleted. Ones a
   * session works in are left alone: a chat took them over.
   */
  const startForDraft = (
    draft: { readonly id: string; readonly title: string },
    worktrees: ReadonlyArray<SessionRepo>,
  ) =>
    Effect.gen(function* () {
      const used = new Set(
        (yield* deps.labels.current).flatMap((labels) =>
          labels.repos.flatMap((repo) => repo.worktree ?? []),
        ),
      );
      const left = worktrees.filter(
        (repo) => repo.worktree !== null && !used.has(repo.worktree),
      );
      if (left.length === 0) return;
      yield* deps.runner.start({
        type: "clean_up_draft_worktrees",
        draftId: draft.id,
        title: draft.title,
        worktrees: left,
        force: false,
      });
    });

  return { start, stop, startForDraft };
};

export type WorktreeCleanup = ReturnType<typeof makeWorktreeCleanup>;
