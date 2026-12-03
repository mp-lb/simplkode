import type { SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as FiberMap from "effect/FiberMap";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";
import type { ReposStore } from "../repos/makeRepos.ts";
import { cleanUpWorktrees } from "./cleanUpWorktrees.ts";

/**
 * Removes archived sessions' worktrees in the background, one job per
 * session, keeping each one's state in its `cleanup` label so the sidebar
 * can show it. Jobs that were under way when the server stopped start
 * again. Starting one for a session replaces any it had.
 */
export const makeWorktreeCleanup = (deps: {
  readonly labels: SessionLabelsStore;
  readonly repos: ReposStore;
  readonly settings: AppSettingsStore;
}) =>
  Effect.gen(function* () {
    const jobs = yield* FiberMap.make<SessionId>();

    const job = (id: SessionId, force: boolean) =>
      Effect.gen(function* () {
        const labels = (yield* deps.labels.current).find((l) => l.id === id);
        if (!labels?.archived) return;
        const problems = yield* cleanUpWorktrees({
          links: labels.repos,
          repos: yield* deps.repos.get,
          force,
          worktreesFolder: (yield* deps.settings.get).worktreesFolder,
        });
        yield* deps.labels.setCleanup(
          id,
          problems.length === 0 ? null : { state: "failed", problems },
        );
      });

    /**
     * Starts removing an archived session's worktrees; with `force`, ones
     * with changes too. A session with none has nothing to clean up.
     */
    const start = (id: SessionId, force: boolean) =>
      Effect.gen(function* () {
        const labels = (yield* deps.labels.current).find((l) => l.id === id);
        if (!labels?.archived) return;
        if (!labels.repos.some((repo) => repo.worktree !== null))
          return yield* deps.labels.setCleanup(id, null);
        yield* deps.labels.setCleanup(id, { state: "cleaning", problems: [] });
        yield* FiberMap.run(jobs, id, job(id, force));
      });

    /** Stops a session's cleanup, as when it's unarchived. */
    const stop = (id: SessionId) => FiberMap.remove(jobs, id);

    yield* Effect.forEach(
      (yield* deps.labels.current).filter(
        (labels) => labels.cleanup?.state === "cleaning",
      ),
      (labels) => start(labels.id, false),
      { discard: true },
    );

    return { start, stop };
  });

export type WorktreeCleanup = Effect.Success<
  ReturnType<typeof makeWorktreeCleanup>
>;
