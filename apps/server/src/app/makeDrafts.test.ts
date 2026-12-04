import { assert, describe, it } from "@effect/vitest";
import type { DraftContent } from "@mp-lb/simplcode-app";
import * as NodeSqliteClient from "@mp-lb/simplcode-shared/nodeSqliteClient";
import type { SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import { runMigrations } from "../persistence/Migrations.ts";
import { makeDrafts } from "./makeDrafts.ts";

const content: DraftContent = {
  sessionId: null,
  title: null,
  text: "Weekly dependency bump",
  attachments: [],
  model: null,
  access: null,
  tags: [],
  notes: "",
  pinned: false,
  repoIds: [],
  worktrees: false,
  userSet: [],
  schedule: null,
};

const mondays = { type: "weekly", days: [1], time: "09:00" } as const;

const current = (drafts: Effect.Success<typeof makeDrafts>) =>
  Stream.runHead(drafts.changes).pipe(Effect.map((all) => all._tag === "Some" ? all.value : []));

const setup = Effect.gen(function* () {
  yield* runMigrations();
  return yield* makeDrafts;
});

describe("makeDrafts", () => {
  it.effect("keeps a schedule, counting scheduling as a launch", () =>
    Effect.gen(function* () {
      const drafts = yield* setup;
      yield* drafts.save("draft:a", { ...content, schedule: mondays });
      const [draft] = yield* current(drafts);
      assert.deepStrictEqual(draft?.schedule, mondays);
      assert.isNotNull(draft?.lastLaunchedAt);

      // It reloads as saved.
      const reloaded = yield* current(yield* makeDrafts);
      assert.deepStrictEqual(reloaded[0]?.schedule, mondays);
      assert.strictEqual(reloaded[0]?.lastLaunchedAt, draft?.lastLaunchedAt);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );

  // Live, for a real clock between the schedule and the launch.
  it.live("records a launch for a scheduled draft only", () =>
    Effect.gen(function* () {
      const drafts = yield* setup;
      yield* drafts.save("draft:a", { ...content, schedule: mondays });
      yield* drafts.save("draft:b", content);
      const before = (yield* current(drafts)).find((d) => d.id === "draft:a");
      yield* Effect.sleep("5 millis");
      yield* drafts.markLaunched("draft:a");
      yield* drafts.markLaunched("draft:b");
      const after = yield* current(drafts);
      const a = after.find((d) => d.id === "draft:a");
      assert.isTrue(a!.lastLaunchedAt! > before!.lastLaunchedAt!);
      assert.isNull(after.find((d) => d.id === "draft:b")?.lastLaunchedAt);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );

  it.effect("never deletes a scheduled draft as empty, and drops a reply's schedule", () =>
    Effect.gen(function* () {
      const drafts = yield* setup;
      yield* drafts.save("draft:a", { ...content, text: "", schedule: mondays });
      yield* drafts.save("reply:x", {
        ...content,
        sessionId: "x" as SessionId,
        schedule: mondays,
      });
      const all = yield* current(drafts);
      assert.isDefined(all.find((d) => d.id === "draft:a"));
      assert.isNull(all.find((d) => d.id === "reply:x")?.schedule);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );

  it.effect("forgets the last launch when the schedule is removed", () =>
    Effect.gen(function* () {
      const drafts = yield* setup;
      yield* drafts.save("draft:a", { ...content, schedule: mondays });
      yield* drafts.save("draft:a", content);
      const [draft] = yield* current(drafts);
      assert.isNull(draft?.schedule);
      assert.isNull(draft?.lastLaunchedAt);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );
});
