import type { Repo, SetupEvent, SetupStep } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { createRepoWorktree } from "../worktrees/createRepoWorktree.ts";
import { StepFailed } from "./StepFailed.ts";

/**
 * Makes a worktree of `repo` named `name` (and on a branch of that name),
 * reporting it as `step`. `onMade` hears of it as soon as it exists, even
 * if the setup is being cancelled, and the step is done once it has.
 */
export const worktreeStep = (input: {
  readonly step: SetupStep;
  readonly repo: Repo;
  readonly name: string;
  readonly worktreesFolder: string;
  readonly onMade: (path: string) => Effect.Effect<void>;
}): Stream.Stream<SetupEvent, StepFailed> =>
  Stream.concat(
    Stream.succeed<SetupEvent>({ _tag: "started", step: input.step.id }),
    Stream.fromEffect(
      createRepoWorktree(input.repo, input.name, input.worktreesFolder).pipe(
        Effect.mapError(
          (error) =>
            new StepFailed({ step: input.step.id, message: error.message }),
        ),
        Effect.tap((worktree) => input.onMade(worktree.path)),
        // Cancelling can't come between making it and `onMade` hearing of it.
        Effect.uninterruptible,
        Effect.as<SetupEvent>({ _tag: "done", step: input.step.id }),
      ),
    ),
  );
