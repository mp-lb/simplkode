import {
  repoWebUrl,
  type PreparedRepos,
  type Repo,
  type RepoId,
  type SetupEvent,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { expandHome } from "../repos/expandHome.ts";
import type { MadeWorktree } from "./MadeWorktree.ts";
import { newWorktreeName } from "./newWorktreeName.ts";
import { planSetup } from "./planSetup.ts";
import { removeMadeWorktrees } from "./removeMadeWorktrees.ts";
import { repoInstructions } from "./repoInstructions.ts";
import type { RepoSetup } from "./RepoSetup.ts";
import { setupCommandStep } from "./setupCommandStep.ts";
import { worktreeStep } from "./worktreeStep.ts";

const steps = (plan: ReadonlyArray<RepoSetup>) =>
  plan.flatMap(({ worktree, setup }) =>
    [worktree, setup].flatMap((s) => (s ? [s] : [])),
  );

/** The session's repos, its agent's folders and instructions, and the repos' tags, once every step is done. */
const prepared = (
  plan: ReadonlyArray<RepoSetup>,
  made: ReadonlyArray<MadeWorktree>,
): PreparedRepos => {
  const places = plan.map(({ repo }) => {
    const worktree = made.find((m) => m.repo.id === repo.id);
    return {
      id: repo.id,
      slug: repo.slug,
      webUrl: repoWebUrl(repo),
      checkout: expandHome(repo.localPath),
      worktree: worktree
        ? { path: worktree.path, branch: worktree.branch }
        : null,
    };
  });
  return {
    repos: places.map((place) => ({
      id: place.id,
      worktree: place.worktree?.path ?? null,
    })),
    folders: places.map((place) => place.worktree?.path ?? place.checkout),
    instructions: places.length > 0 ? repoInstructions(places) : "",
    tags: [...new Set(plan.flatMap(({ repo }) => repo.tags))],
  };
};

/**
 * Gets `repoIds` ready for a new session, as a stream of `SetupEvent`s:
 * the plan, then each step as it runs. With `worktrees`, each repo gets a
 * new worktree (all on one new branch name) and its setup command runs
 * there; otherwise the session uses their checkouts. It ends with `ready`,
 * or `failed` at the first step that fails. A setup that fails or is
 * interrupted (the client cancelled or went away) removes the worktrees it
 * made, killing a running setup command first.
 */
export const prepareSessionRepos = (input: {
  /** The repos with their settings in effect, files freshly read. */
  readonly repos: ReadonlyArray<Repo>;
  readonly repoIds: ReadonlyArray<RepoId>;
  readonly worktrees: boolean;
  readonly worktreesFolder: string;
}) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const wanted = new Set(input.repoIds);
      const relevant = input.repos.filter((repo) => wanted.has(repo.id));

      const plan = planSetup({
        repos: relevant,
        repoIds: input.repoIds,
        worktrees: input.worktrees,
      });
      if (plan === null)
        return Stream.fromIterable<SetupEvent>([
          { _tag: "plan", steps: [] },
          {
            _tag: "failed",
            step: "",
            message: "One of the chat's repos no longer exists.",
          },
        ]);

      const name = newWorktreeName();
      const made: Array<MadeWorktree> = [];
      let finished = false;
      const cleanUp = Effect.suspend(() =>
        finished
          ? Effect.void
          : removeMadeWorktrees(made.splice(0), input.worktreesFolder),
      );

      const repoSteps = ({ repo, worktree, setup }: RepoSetup) => {
        const make = worktree
          ? worktreeStep({
              step: worktree,
              repo,
              name,
              worktreesFolder: input.worktreesFolder,
              onMade: (path) => made.push({ repo, path, branch: name }),
            })
          : Stream.empty;
        const run = Stream.suspend(() => {
          const path = made.find((m) => m.repo.id === repo.id)?.path;
          return setup && path ? setupCommandStep(setup, path) : Stream.empty;
        });
        return Stream.concat(make, run);
      };

      return Stream.concat(
        Stream.succeed<SetupEvent>({ _tag: "plan", steps: steps(plan) }),
        Stream.fromIterable(plan).pipe(Stream.flatMap(repoSteps)),
      ).pipe(
        Stream.concat(
          Stream.sync((): SetupEvent => {
            finished = true;
            return { _tag: "ready", prepared: prepared(plan, made) };
          }),
        ),
        Stream.catchTag("StepFailed", (failure) =>
          Stream.fromEffect(
            cleanUp.pipe(
              Effect.as<SetupEvent>({
                _tag: "failed",
                step: failure.step,
                message: failure.message,
              }),
            ),
          ),
        ),
        Stream.onExit(() => cleanUp),
      );
    }),
  );
