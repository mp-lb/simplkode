import { assert, describe, it } from "@effect/vitest";
import { RepoId, type JobTask, type SessionLabels } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";

import type { JobRunner } from "../jobs/makeJobRunner.ts";
import type { JobsStore } from "../jobs/makeJobs.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";
import { makeWorktreeCleanup } from "./makeWorktreeCleanup.ts";

const repoId = RepoId.make("00000000-0000-4000-8000-000000000001");

const setup = (sessionWorktrees: ReadonlyArray<string>) => {
  const started: Array<JobTask> = [];
  const cleanup = makeWorktreeCleanup({
    labels: {
      current: Effect.succeed([
        {
          repos: sessionWorktrees.map((worktree) => ({ id: repoId, worktree })),
        },
      ] as unknown as ReadonlyArray<SessionLabels>),
    } as unknown as SessionLabelsStore,
    jobs: { current: Effect.succeed([]) } as unknown as JobsStore,
    runner: {
      start: (task: JobTask) => Effect.sync(() => void started.push(task)),
    } as unknown as JobRunner,
  });
  return { started, cleanup };
};

describe("makeWorktreeCleanup", () => {
  it.effect("cleans up a draft's worktrees, except ones a chat took over", () =>
    Effect.gen(function* () {
      const { started, cleanup } = setup(["/wt/app/taken"]);
      const mine = { id: repoId, worktree: "/wt/app/mine" };

      yield* cleanup.startForDraft({ id: "draft:a", title: "Fix it" }, [
        mine,
        { id: repoId, worktree: "/wt/app/taken" },
      ]);

      assert.deepStrictEqual(started, [
        {
          type: "clean_up_draft_worktrees",
          draftId: "draft:a",
          title: "Fix it",
          worktrees: [mine],
          force: false,
        },
      ]);
    }),
  );

  it.effect("starts nothing when a chat took them all", () =>
    Effect.gen(function* () {
      const { started, cleanup } = setup(["/wt/app/taken"]);
      yield* cleanup.startForDraft({ id: "draft:a", title: "Fix it" }, [
        { id: repoId, worktree: "/wt/app/taken" },
      ]);
      assert.deepStrictEqual(started, []);
    }),
  );
});
