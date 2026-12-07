import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { JobOutcome } from "../jobs/JobOutcome.ts";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";
import type { ReposStore } from "../repos/makeRepos.ts";
import { cleanUpWorktrees } from "./cleanUpWorktrees.ts";

/**
 * Removes an archived session's worktrees; with `force`, ones with changes
 * too. One that's no longer archived has nothing to clean up.
 */
export const cleanUpSessionWorktrees = (
  deps: {
    readonly labels: SessionLabelsStore;
    readonly repos: ReposStore;
    readonly settings: AppSettingsStore;
  },
  task: { readonly sessionId: SessionId; readonly force: boolean },
): Effect.Effect<JobOutcome> =>
  Effect.gen(function* () {
    const labels = (yield* deps.labels.current).find(
      (l) => l.id === task.sessionId,
    );
    if (!labels?.archived) return { problems: [], error: null };
    const problems = yield* cleanUpWorktrees({
      links: labels.repos,
      repos: yield* deps.repos.get,
      force: task.force,
      worktreesFolder: (yield* deps.settings.get).worktreesFolder,
    });
    return { problems, error: null };
  });
