import { assert, describe, it } from "@effect/vitest";
import { Job } from "@mp-lb/simplkode-app";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

import migration from "./026_Jobs.ts";

const sessionA = "11111111-1111-4111-8111-111111111111";
const sessionB = "22222222-2222-4222-8222-222222222222";
const problem = {
  repoId: "33333333-3333-4333-8333-333333333333",
  path: "/w/a",
  reason: "dirty",
  message: "It has changes.",
};

describe("026_Jobs", () => {
  it.effect(
    "turns archived sessions' cleanups into jobs and drops the label",
    () =>
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`
        CREATE TABLE app_session_labels (
          session_id TEXT PRIMARY KEY,
          archived INTEGER NOT NULL,
          cleanup TEXT
        )
      `;
        yield* sql`
        INSERT INTO app_session_labels (session_id, archived, cleanup) VALUES
          (${sessionA}, 1, ${JSON.stringify({ state: "cleaning", problems: [] })}),
          (${sessionB}, 1, ${JSON.stringify({ state: "failed", problems: [problem] })}),
          ('44444444-4444-4444-8444-444444444444', 1, NULL)
      `;

        yield* migration;

        const rows = yield* sql<{
          readonly id: string;
          readonly task: string;
          readonly state: string;
          readonly startedAt: string;
          readonly problems: string;
        }>`
        SELECT id, task, state, started_at AS "startedAt", problems FROM app_jobs
      `;
        const jobs = rows
          .map((row) =>
            Schema.decodeUnknownSync(Job)({
              id: row.id,
              task: JSON.parse(row.task),
              state: row.state,
              startedAt: row.startedAt,
              finishedAt: null,
              progress: null,
              problems: JSON.parse(row.problems),
              error: null,
            }),
          )
          .toSorted((a, b) =>
            a.task.type === "clean_up_worktrees" &&
            b.task.type === "clean_up_worktrees"
              ? a.task.sessionId.localeCompare(b.task.sessionId)
              : 0,
          );
        assert.deepStrictEqual<unknown>(
          jobs.map((job) => [job.task, job.state, job.problems]),
          [
            [
              { type: "clean_up_worktrees", sessionId: sessionA, force: false },
              "running",
              [],
            ],
            [
              { type: "clean_up_worktrees", sessionId: sessionB, force: false },
              "failed",
              [problem],
            ],
          ],
        );

        const columns = yield* sql<{ readonly name: string }>`
        SELECT name FROM pragma_table_info('app_session_labels')
      `;
        assert.notInclude(
          columns.map((column) => column.name),
          "cleanup",
        );
      }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );
});
