import { Job, type JobId } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";

type Row = {
  readonly id: string;
  readonly task: string;
  readonly state: string;
  readonly startedAt: string;
  readonly progress: string | null;
  readonly problems: string;
  readonly error: string | null;
};

const decodeJob = Schema.decodeUnknownOption(Job);

const oldestFirst = (jobs: ReadonlyArray<Job>) =>
  jobs.toSorted((a, b) => a.startedAt.localeCompare(b.startedAt));

/**
 * The background jobs under way or stuck, stored in `app_jobs` and kept in
 * memory so `jobs` can follow them, oldest first. Unreadable rows are
 * left out.
 */
export const makeJobs = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT id, task, state, started_at AS "startedAt", progress, problems, error
    FROM app_jobs
  `;
  const all = yield* SubscriptionRef.make<ReadonlyArray<Job>>(
    oldestFirst(
      rows.flatMap((row) => {
        try {
          const job = decodeJob({
            id: row.id,
            task: JSON.parse(row.task),
            state: row.state,
            startedAt: row.startedAt,
            progress: row.progress === null ? null : JSON.parse(row.progress),
            problems: JSON.parse(row.problems),
            error: row.error,
          });
          return job._tag === "Some" ? [job.value] : [];
        } catch {
          return [];
        }
      }),
    ),
  );

  // One change at a time, so a job's progress never overwrites its outcome.
  const lock = yield* Semaphore.make(1);

  /** Stores a job, new or changed. */
  const put = (job: Job) =>
    Effect.gen(function* () {
      yield* sql`
        INSERT INTO app_jobs (id, task, state, started_at, progress, problems, error)
        VALUES (
          ${job.id},
          ${JSON.stringify(job.task)},
          ${job.state},
          ${job.startedAt},
          ${job.progress === null ? null : JSON.stringify(job.progress)},
          ${JSON.stringify(job.problems)},
          ${job.error}
        )
        ON CONFLICT (id) DO UPDATE SET
          task = excluded.task,
          state = excluded.state,
          started_at = excluded.started_at,
          progress = excluded.progress,
          problems = excluded.problems,
          error = excluded.error
      `;
      yield* SubscriptionRef.update(all, (jobs) =>
        oldestFirst([...jobs.filter((other) => other.id !== job.id), job]),
      );
    }).pipe(lock.withPermits(1), Effect.orDie);

  return {
    changes: SubscriptionRef.changes(all),
    current: SubscriptionRef.get(all),
    put,
    /** Changes a job that's still there; a removed one stays removed. */
    update: (id: JobId, change: (job: Job) => Job) =>
      Effect.gen(function* () {
        const job = (yield* SubscriptionRef.get(all)).find((j) => j.id === id);
        if (job) yield* put(change(job));
      }),
    remove: (id: JobId) =>
      Effect.gen(function* () {
        yield* sql`DELETE FROM app_jobs WHERE id = ${id}`;
        yield* SubscriptionRef.update(all, (jobs) =>
          jobs.filter((job) => job.id !== id),
        );
      }).pipe(lock.withPermits(1), Effect.orDie),
  };
});

export type JobsStore = Effect.Success<typeof makeJobs>;
