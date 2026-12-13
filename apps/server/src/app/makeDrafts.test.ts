import { assert, describe, it } from "@effect/vitest";
import { RepoId, type DraftContent } from "@mp-lb/simplkode-app";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import type { SessionId } from "@mp-lb/simplkode-sessions";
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
  Stream.runHead(drafts.changes).pipe(
    Effect.map((all) => (all._tag === "Some" ? all.value : [])),
  );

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
  it.live("keeps a scheduled draft for next time, and uses up a one-off", () =>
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
      assert.isUndefined(after.find((d) => d.id === "draft:b"));
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );

  it.effect("holds its launches' worktrees until its chat takes them", () =>
    Effect.gen(function* () {
      const drafts = yield* setup;
      const repoId = RepoId.make("00000000-0000-4000-8000-000000000001");
      const made = { id: repoId, worktree: "/wt/app/wt-1" };
      yield* drafts.save("draft:a", { ...content, schedule: mondays });
      assert.isTrue(yield* drafts.holdWorktree("draft:a", made));
      assert.isFalse(yield* drafts.holdWorktree("draft:gone", made));

      // Saving leaves them alone, and it reloads with them.
      yield* drafts.save("draft:a", {
        ...content,
        schedule: mondays,
        text: "x",
      });
      const reloaded = yield* current(yield* makeDrafts);
      assert.deepStrictEqual(reloaded[0]?.madeWorktrees, [made]);

      yield* drafts.markLaunched("draft:a");
      assert.deepStrictEqual((yield* current(drafts))[0]?.madeWorktrees, []);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );

  it.effect("remembers the agent's chat that created a draft", () =>
    Effect.gen(function* () {
      const drafts = yield* setup;
      const chat = "thread-1" as SessionId;
      yield* drafts.saveByAgent("draft:a", content, chat);
      const [created] = yield* current(drafts);
      assert.strictEqual(created?.createdBy, chat);
      assert.isNotNull(created?.agentSavedAt);

      // The user's saves keep its creator and when its agent last saved it.
      yield* drafts.save("draft:a", { ...content, text: "Edited" });
      const [edited] = yield* current(yield* makeDrafts);
      assert.strictEqual(edited?.createdBy, chat);
      assert.strictEqual(edited?.agentSavedAt, created?.agentSavedAt);

      // A draft the user made has no creator, whoever saves it later.
      yield* drafts.save("draft:b", content);
      yield* drafts.saveByAgent("draft:b", content, chat);
      const b = (yield* current(drafts)).find((d) => d.id === "draft:b");
      assert.isNull(b?.createdBy);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );

  it.effect("never deletes a draft holding worktrees as empty", () =>
    Effect.gen(function* () {
      const drafts = yield* setup;
      const made = {
        id: RepoId.make("00000000-0000-4000-8000-000000000001"),
        worktree: "/wt/app/wt-1",
      };
      yield* drafts.save("draft:a", content);
      yield* drafts.holdWorktree("draft:a", made);
      yield* drafts.save("draft:a", { ...content, text: "" });
      assert.lengthOf(yield* current(drafts), 1);

      yield* drafts.releaseWorktrees("draft:a", ["/wt/app/wt-1"]);
      assert.deepStrictEqual((yield* current(drafts))[0]?.madeWorktrees, []);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );

  it.effect(
    "never deletes a scheduled draft as empty, and drops a reply's schedule",
    () =>
      Effect.gen(function* () {
        const drafts = yield* setup;
        yield* drafts.save("draft:a", {
          ...content,
          text: "",
          schedule: mondays,
        });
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
