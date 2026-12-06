import { assert, describe, it } from "@effect/vitest";
import * as NodeSqliteClient from "@mp-lb/simplcode-shared/nodeSqliteClient";
import { SessionError, SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";

import { runMigrations } from "../../persistence/Migrations.ts";
import { makeDrafts } from "../makeDrafts.ts";
import { makeSessionLabels } from "../makeSessionLabels.ts";
import { deleteArchivedChats } from "./deleteArchivedChats.ts";
import type { JobProgress } from "./JobProgress.ts";

const id = (n: number) =>
  SessionId.make(`0000000${n}-0000-4000-8000-000000000000`);

describe("deleteArchivedChats", () => {
  it.effect(
    "deletes archived chats, skipping unarchived ones and counting failures",
    () =>
      Effect.gen(function* () {
        yield* runMigrations();
        const labels = yield* makeSessionLabels;
        const drafts = yield* makeDrafts;
        for (const n of [1, 2, 3, 4]) yield* labels.archive(id(n), true);
        // Unarchived since the job started: kept.
        yield* labels.archive(id(2), false);
        yield* labels.setNotes(id(2), "keep me");

        const deleted: Array<SessionId> = [];
        const archivedWhileDeleting: Array<number> = [];
        const progress: Array<JobProgress> = [];
        const outcome = yield* deleteArchivedChats(
          {
            labels,
            drafts,
            deleteSession: (sessionId) =>
              sessionId === id(3)
                ? Effect.fail(
                    new SessionError({ reason: "not_found", message: "Gone." }),
                  )
                : sessionId === id(4)
                  ? Effect.fail(
                      new SessionError({
                        reason: "rejected",
                        message: "Busy.",
                      }),
                    )
                  : Effect.gen(function* () {
                      // Chats deleted before stay archived until the job ends.
                      archivedWhileDeleting.push(
                        (yield* labels.current).filter((l) => l.archived)
                          .length,
                      );
                      deleted.push(sessionId);
                    }),
          },
          [id(1), id(2), id(3), id(4)],
          (p) => Effect.sync(() => progress.push(p)),
        );

        assert.deepStrictEqual(deleted, [id(1)]);
        assert.deepStrictEqual(archivedWhileDeleting, [3]);
        assert.strictEqual(
          outcome.error,
          "Couldn't delete 1 of 4 chats: Busy.",
        );
        assert.deepStrictEqual(progress.at(-1), { done: 4, total: 4 });
        // Deleted and already-gone chats lose their labels; the rest keep them.
        assert.deepStrictEqual(
          (yield* labels.current).map((l) => l.id).toSorted(),
          [id(2), id(4)],
        );
      }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );
});
