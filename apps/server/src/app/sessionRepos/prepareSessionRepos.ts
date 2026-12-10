import {
  repoWebUrl,
  type PreparedRepos,
  type Repo,
  type RepoId,
  type SessionRepo,
  type SetupEvent,
  type SetupStep,
} from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { expandHome } from "../repos/expandHome.ts";
import { findReusableWorktrees } from "./findReusableWorktrees.ts";
import type { MadeWorktree } from "./MadeWorktree.ts";
import { newWorktreeName } from "./newWorktreeName.ts";
import { planSetup } from "./planSetup.ts";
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

/** A worktree step the draft's earlier launch already did. */
const reusedStep = (step: SetupStep) =>
  Stream.fromIterable<SetupEvent>([
    { _tag: "started", step: step.id },
    { _tag: "done", step: step.id },
  ]);

/**
 * Gets `repoIds` ready for a draft's new session, as a stream of
 * `SetupEvent`s: the plan, then each step as it runs. With `worktrees`,
 * each repo gets a worktree and its setup command runs there; otherwise the
 * session uses their checkouts. A worktree the draft holds from an earlier
 * launch is reused; new ones are all on one new branch name, and
 * `onMade` hears of each as soon as it exists, so the draft holds it.
 * Held worktrees this launch won't use go to `onUnused` first. It ends with
 * `ready`, or `failed` at the first step that fails. Nothing is removed if
 * it fails or is interrupted: the draft still holds what was made.
 */
export const prepareSessionRepos = (input: {
  /** The repos with their settings in effect, files freshly read. */
  readonly repos: ReadonlyArray<Repo>;
  readonly repoIds: ReadonlyArray<RepoId>;
  readonly worktrees: boolean;
  readonly worktreesFolder: string;
  /** The worktrees the draft holds from earlier launches. */
  readonly held: ReadonlyArray<SessionRepo>;
  readonly onMade: (made: SessionRepo) => Effect.Effect<void>;
  readonly onUnused: (
    unused: ReadonlyArray<SessionRepo>,
  ) => Effect.Effect<void>;
}) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const wanted = new Set(input.repoIds);
      const relevant = input.repos.filter((repo) => wanted.has(repo.id));

      const planned = planSetup({
        repos: relevant,
        repoIds: input.repoIds,
        worktrees: input.worktrees,
      });
      if (planned === null)
        return Stream.fromIterable<SetupEvent>([
          { _tag: "plan", steps: [] },
          {
            _tag: "failed",
            step: "",
            message: "One of the chat's repos no longer exists.",
          },
        ]);

      const { reused, unused } = yield* findReusableWorktrees({
        plan: planned,
        held: input.held,
        worktreesFolder: input.worktreesFolder,
      });
      if (unused.length > 0) yield* input.onUnused(unused);
      const isReused = (repo: Repo) =>
        reused.some((r) => r.repo.id === repo.id);
      const plan = planned.map((setup) =>
        setup.worktree && isReused(setup.repo)
          ? {
              ...setup,
              worktree: {
                ...setup.worktree,
                label: `Reuse the worktree of ${setup.repo.slug}`,
              },
            }
          : setup,
      );

      const name = newWorktreeName();
      const made: Array<MadeWorktree> = [...reused];

      const repoSteps = ({ repo, worktree, setup }: RepoSetup) => {
        const make = !worktree
          ? Stream.empty
          : isReused(repo)
            ? reusedStep(worktree)
            : worktreeStep({
                step: worktree,
                repo,
                name,
                worktreesFolder: input.worktreesFolder,
                onMade: (path) =>
                  Effect.suspend(() => {
                    made.push({ repo, path, branch: name });
                    return input.onMade({ id: repo.id, worktree: path });
                  }),
              });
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
          Stream.sync(
            (): SetupEvent => ({
              _tag: "ready",
              prepared: prepared(plan, made),
            }),
          ),
        ),
        Stream.catchTag("StepFailed", (failure) =>
          Stream.succeed<SetupEvent>({
            _tag: "failed",
            step: failure.step,
            message: failure.message,
          }),
        ),
      );
    }),
  );
