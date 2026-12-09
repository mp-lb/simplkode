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
  readonly finishedAt: string | null;
  readonly progress: string | null;
  readonly problems: string;
  readonly error: string | null;
};

const decodeJob = Schema.decodeUnknownOption(Job);

/** How long a done job stays as history. */
const historyMs = 24 * 60 * 60 * 1000;

const oldestFirst = (jobs: ReadonlyArray<Job>) =>
  jobs.toSorted((a, b) => a.startedAt.localeCompare(b.startedAt));

/**
 * The background jobs under way, stuck or done, stored in `app_jobs` and
 * kept in memory so `jobs` can follow them, oldest first. Unreadable rows
 * are left out.
 */
export const makeJobs = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT id, task, state, started_at AS "startedAt",
      finished_at AS "finishedAt", progress, problems, error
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
            finishedAt: row.finishedAt,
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

  const remove = (id: JobId) =>
    Effect.gen(function* () {
      yield* sql`DELETE FROM app_jobs WHERE id = ${id}`;
      yield* SubscriptionRef.update(all, (jobs) =>
        jobs.filter((job) => job.id !== id),
      );
    }).pipe(lock.withPermits(1), Effect.orDie);

  /** Stores a job, new or changed. */
  const put = (job: Job) =>
    Effect.gen(function* () {
      yield* sql`
        INSERT INTO app_jobs (id, task, state, started_at, finished_at, progress, problems, error)
        VALUES (
          ${job.id},
          ${JSON.stringify(job.task)},
          ${job.state},
          ${job.startedAt},
          ${job.finishedAt},
          ${job.progress === null ? null : JSON.stringify(job.progress)},
          ${JSON.stringify(job.problems)},
          ${job.error}
        )
        ON CONFLICT (id) DO UPDATE SET
          task = excluded.task,
          state = excluded.state,
          started_at = excluded.started_at,
          finished_at = excluded.finished_at,
          progress = excluded.progress,
          problems = excluded.problems,
          error = excluded.error
      `;
      yield* SubscriptionRef.update(all, (jobs) =>
        oldestFirst([...jobs.filter((other) => other.id !== job.id), job]),
      );
    }).pipe(lock.withPermits(1), Effect.orDie);

  /** Forgets the done jobs `which` picks. */
  const forgetDone = (which: (job: Job) => boolean) =>
    Effect.gen(function* () {
      const gone = (yield* SubscriptionRef.get(all)).filter(
        (job) => job.state === "done" && which(job),
      );
      yield* Effect.forEach(gone, (job) => remove(job.id), { discard: true });
    });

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
    remove,
    /** Forgets jobs done more than a day ago: history only goes back that far. */
    forgetOldDone: forgetDone(
      (job) =>
        job.finishedAt !== null &&
        Date.now() - Date.parse(job.finishedAt) > historyMs,
    ),
    /** Forgets every done job, clearing the history. */
    forgetAllDone: forgetDone(() => true),
  };
});

export type JobsStore = Effect.Success<typeof makeJobs>;
