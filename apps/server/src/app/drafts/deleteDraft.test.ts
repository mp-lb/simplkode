import { assert, describe, it } from "@effect/vitest";
import {
  RepoId,
  type DraftContent,
  type SessionRepo,
} from "@mp-lb/simplkode-app";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import { runMigrations } from "../../persistence/Migrations.ts";
import type { WorktreeCleanup } from "../cleanup/makeWorktreeCleanup.ts";
import { makeDrafts } from "../makeDrafts.ts";
import { deleteDraft } from "./deleteDraft.ts";

const content: DraftContent = {
  sessionId: null,
  title: "Fix the build",
  text: "Fix it",
  attachments: [],
  model: null,
  access: null,
  tags: [],
  notes: "",
  pinned: false,
  repoIds: [],
  worktrees: true,
  userSet: [],
  schedule: null,
};

const made = {
  id: RepoId.make("00000000-0000-4000-8000-000000000001"),
  worktree: "/wt/app/wt-1",
};

const recordingCleanup = () => {
  const started: Array<{
    title: string;
    worktrees: ReadonlyArray<SessionRepo>;
  }> = [];
  const cleanup = {
    startForDraft: (
      draft: { title: string },
      worktrees: ReadonlyArray<SessionRepo>,
    ) =>
      Effect.sync(() => {
        started.push({ title: draft.title, worktrees });
      }),
  } as unknown as WorktreeCleanup;
  return { started, cleanup };
};

describe("deleteDraft", () => {
  it.effect("hands the worktrees it held to a cleanup, then deletes it", () =>
    Effect.gen(function* () {
      yield* runMigrations();
      const drafts = yield* makeDrafts;
      const { started, cleanup } = recordingCleanup();
      yield* drafts.save("draft:a", content);
      yield* drafts.holdWorktree("draft:a", made);

      yield* deleteDraft({ drafts, cleanup }, "draft:a");

      assert.deepStrictEqual(started, [
        { title: "Fix the build", worktrees: [made] },
      ]);
      const left = yield* Stream.runHead(drafts.changes);
      assert.deepStrictEqual(left._tag === "Some" ? left.value : null, []);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );

  it.effect("starts no cleanup for a draft holding none", () =>
    Effect.gen(function* () {
      yield* runMigrations();
      const drafts = yield* makeDrafts;
      const { started, cleanup } = recordingCleanup();
      yield* drafts.save("draft:a", content);

      yield* deleteDraft({ drafts, cleanup }, "draft:a");

      assert.deepStrictEqual(started, []);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );
});
