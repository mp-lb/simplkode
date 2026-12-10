import type { SessionRepo } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import type { JobOutcome } from "../jobs/JobOutcome.ts";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { ReposStore } from "../repos/makeRepos.ts";
import { cleanUpWorktrees } from "./cleanUpWorktrees.ts";

/**
 * Removes worktrees a deleted draft held (or a draft's launch stopped
 * using); with `force`, ones with changes too.
 */
export const cleanUpDraftWorktrees = (
  deps: {
    readonly repos: ReposStore;
    readonly settings: AppSettingsStore;
  },
  task: {
    readonly worktrees: ReadonlyArray<SessionRepo>;
    readonly force: boolean;
  },
): Effect.Effect<JobOutcome> =>
  Effect.gen(function* () {
    const problems = yield* cleanUpWorktrees({
      links: task.worktrees,
      repos: yield* deps.repos.get,
      force: task.force,
      worktreesFolder: (yield* deps.settings.get).worktreesFolder,
    });
    return { problems, error: null };
  });
