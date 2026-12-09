import { assert, describe, it } from "@effect/vitest";
import type { CleanupProblem, JobTask } from "@mp-lb/simplkode-app";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import { SessionId } from "@mp-lb/simplkode-sessions";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";

import { runMigrations } from "../../persistence/Migrations.ts";
import type { JobOutcome } from "./JobOutcome.ts";
import { makeJobRunner } from "./makeJobRunner.ts";
import { makeJobs } from "./makeJobs.ts";

const task: JobTask = {
  type: "clean_up_worktrees",
  sessionId: SessionId.make("11111111-1111-4111-8111-111111111111"),
  force: false,
};

const problem: CleanupProblem = {
  repoId: "22222222-2222-4222-8222-222222222222" as CleanupProblem["repoId"],
  path: "/w/a",
  reason: "dirty",
  message: "It has changes.",
};

/** A runner whose tasks end with the outcomes given, in turn, once let go. */
const setup = (outcomes: Array<JobOutcome>) =>
  Effect.gen(function* () {
    yield* runMigrations();
    const jobs = yield* makeJobs;
    const go = yield* Deferred.make<void>();
    const forces: Array<boolean> = [];
    const runner = yield* makeJobRunner({
      jobs,
      perform: (given) =>
        Effect.gen(function* () {
          if (given.type === "clean_up_worktrees") forces.push(given.force);
          yield* Deferred.await(go);
          return outcomes.shift() ?? { problems: [], error: null };
        }),
    });
    return { jobs, runner, go, forces };
  });

const settle = Effect.yieldNow.pipe(Effect.repeat({ times: 20 }));

describe("makeJobRunner", () => {
  it.effect("keeps a job while it runs, and as done once it's done", () =>
    Effect.gen(function* () {
      const { jobs, runner, go } = yield* setup([]);
      yield* runner.start(task);
      const [running] = yield* jobs.current;
      assert.strictEqual(running?.state, "running");

      yield* Deferred.succeed(go, undefined);
      yield* settle;
      const [done] = yield* jobs.current;
      assert.strictEqual(done?.state, "done");
      assert.isNotNull(done?.finishedAt);

      yield* jobs.forgetAllDone;
      assert.deepStrictEqual(yield* jobs.current, []);
    }).pipe(
      Effect.scoped,
      Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })),
    ),
  );

  it.effect("keeps a stuck job, and tries it again with force", () =>
    Effect.gen(function* () {
      const { jobs, runner, go, forces } = yield* setup([
        { problems: [problem], error: null },
      ]);
      yield* runner.start(task);
      yield* Deferred.succeed(go, undefined);
      yield* settle;
      const [stuck] = yield* jobs.current;
      assert.strictEqual(stuck?.state, "failed");
      assert.deepStrictEqual(stuck?.problems, [problem]);

      yield* runner.retry(stuck!.id, true);
      yield* settle;
      assert.deepStrictEqual(forces, [false, true]);
      assert.deepStrictEqual(
        (yield* jobs.current).map((job) => job.state),
        ["done"],
      );
    }).pipe(
      Effect.scoped,
      Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })),
    ),
  );

  it.effect("starts again the jobs that were running when it stopped", () =>
    Effect.gen(function* () {
      const { jobs, runner } = yield* setup([]);
      yield* runner.start(task);
      const [left] = yield* jobs.current;

      // A new runner over the same store, as after a restart.
      const restarted = yield* makeJobs;
      const ran: Array<string> = [];
      yield* makeJobRunner({
        jobs: restarted,
        perform: () =>
          Effect.sync(() => {
            ran.push("ran");
            return { problems: [], error: null };
          }),
      });
      yield* settle;
      assert.deepStrictEqual(ran, ["ran"]);
      assert.strictEqual(
        (yield* restarted.current).find((j) => j.id === left?.id)?.state,
        "done",
      );
    }).pipe(
      Effect.scoped,
      Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })),
    ),
  );

  it.effect("forgets jobs done more than a day ago", () =>
    Effect.gen(function* () {
      const { jobs, runner, go } = yield* setup([]);
      yield* runner.start(task);
      yield* Deferred.succeed(go, undefined);
      yield* settle;
      const [done] = yield* jobs.current;
      yield* jobs.put({
        ...done!,
        finishedAt: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
      });

      yield* jobs.forgetOldDone;
      assert.deepStrictEqual(yield* jobs.current, []);
    }).pipe(
      Effect.scoped,
      Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })),
    ),
  );
});
