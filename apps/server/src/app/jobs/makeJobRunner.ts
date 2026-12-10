import { type Job, JobId, type JobTask } from "@mp-lb/simplkode-app";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as FiberMap from "effect/FiberMap";
import type { JobOutcome } from "./JobOutcome.ts";
import type { JobProgress } from "./JobProgress.ts";
import type { JobsStore } from "./makeJobs.ts";

/** Does a job's task, reporting progress as it goes. */
export type PerformTask = (
  task: JobTask,
  report: (progress: JobProgress) => Effect.Effect<void>,
) => Effect.Effect<JobOutcome>;

/**
 * Runs background jobs, one fiber each. A job that ends with nothing left
 * to do is kept as `done`, as history, for a day; otherwise it's kept as
 * `failed`, with its problems or error, until it's tried again or
 * dismissed. Jobs that were running when the server stopped start again.
 */
export const makeJobRunner = (deps: {
  readonly jobs: JobsStore;
  readonly perform: PerformTask;
}) =>
  Effect.gen(function* () {
    const fibers = yield* FiberMap.make<JobId>();

    const work = (job: Job) =>
      deps
        .perform(job.task, (progress) =>
          deps.jobs.update(job.id, (current) => ({ ...current, progress })),
        )
        .pipe(
          Effect.catchCause(
            (cause): Effect.Effect<JobOutcome> =>
              Effect.as(Effect.logError("Job failed", cause), {
                problems: [],
                error: Cause.pretty(cause).split("\n")[0] ?? "It failed.",
              }),
          ),
          Effect.flatMap((outcome) =>
            Effect.andThen(
              deps.jobs.update(job.id, (current) => ({
                ...current,
                state:
                  outcome.problems.length === 0 && outcome.error === null
                    ? "done"
                    : "failed",
                finishedAt: new Date().toISOString(),
                problems: outcome.problems,
                error: outcome.error,
              })),
              deps.jobs.forgetOldDone,
            ),
          ),
        );

    /** Stores a job as running and runs it, replacing any run it had. */
    const run = (job: Job) =>
      Effect.gen(function* () {
        const running: Job = {
          ...job,
          state: "running",
          startedAt: new Date().toISOString(),
          finishedAt: null,
          progress: null,
          problems: [],
          error: null,
        };
        yield* deps.jobs.put(running);
        yield* FiberMap.run(fibers, job.id, work(running));
      });

    /** Stops a job and forgets it, leaving what it hadn't done. */
    const remove = (id: JobId) =>
      Effect.andThen(FiberMap.remove(fibers, id), deps.jobs.remove(id));

    yield* deps.jobs.forgetOldDone;
    yield* Effect.forEach(
      (yield* deps.jobs.current).filter((job) => job.state === "running"),
      run,
      { discard: true },
    );

    return {
      /** Starts a new job for a task. */
      start: (task: JobTask) =>
        run({
          id: JobId.make(crypto.randomUUID()),
          task,
          state: "running",
          startedAt: new Date().toISOString(),
          finishedAt: null,
          progress: null,
          problems: [],
          error: null,
        }),
      run,
      remove,
      /** Tries a failed job again; `force` applies to a worktree cleanup. */
      retry: (id: JobId, force: boolean) =>
        Effect.gen(function* () {
          const job = (yield* deps.jobs.current).find((j) => j.id === id);
          if (job?.state !== "failed") return;
          yield* run({
            ...job,
            task:
              job.task.type === "delete_archived_chats"
                ? job.task
                : { ...job.task, force },
          });
        }),
    };
  });

export type JobRunner = Effect.Success<ReturnType<typeof makeJobRunner>>;
