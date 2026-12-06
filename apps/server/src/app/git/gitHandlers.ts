import {
  GitCallError,
  type GitTarget,
  type RepoId,
} from "@mp-lb/simplcode-app";
import type { SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";
import type { ReposStore } from "../repos/makeRepos.ts";
import { commitPlace } from "./commitPlace.ts";
import { readPlaceStatus } from "./readPlaceStatus.ts";
import { resolveGitPlaces } from "./resolveGitPlaces.ts";
import { syncPlace } from "./syncPlace.ts";

// Reading status is local; syncing goes over the network.
const STATUS_CONCURRENCY = 8;
const SYNC_CONCURRENCY = 4;

/** The Git integration's calls: status, sync and commit, in a session's repos or every repo. */
export const gitHandlers = (deps: {
  readonly labels: SessionLabelsStore;
  readonly repos: ReposStore;
  readonly settings: AppSettingsStore;
}) => {
  const places = (target: GitTarget) =>
    Effect.gen(function* () {
      const { integrations } = yield* deps.settings.get;
      if (!integrations.git)
        return yield* new GitCallError({
          reason: "disabled",
          message: "The Git integration is off.",
        });
      const [labels, repos] = yield* Effect.all([
        deps.labels.current,
        deps.repos.get,
      ]);
      return yield* resolveGitPlaces(target, labels, repos);
    });

  return {
    gitStatus: ({ target }: { readonly target: GitTarget }) =>
      places(target).pipe(
        Effect.flatMap((found) =>
          Effect.forEach(found, readPlaceStatus, {
            concurrency: STATUS_CONCURRENCY,
          }),
        ),
      ),
    gitSync: ({
      target,
      publish,
    }: {
      readonly target: GitTarget;
      readonly publish: boolean;
    }) =>
      Stream.unwrap(
        places(target).pipe(
          Effect.map((found) =>
            Stream.fromIterable(found).pipe(
              Stream.mapEffect((place) => syncPlace(place, publish), {
                concurrency: SYNC_CONCURRENCY,
                unordered: true,
              }),
            ),
          ),
        ),
      ),
    gitCommit: ({
      sessionId,
      repoId,
      message,
    }: {
      readonly sessionId: SessionId;
      readonly repoId: RepoId;
      readonly message: string;
    }) =>
      places({ _tag: "session", sessionId, repoIds: [repoId] }).pipe(
        Effect.flatMap(([place]) =>
          place
            ? commitPlace(place, message)
            : Effect.fail(
                new GitCallError({
                  reason: "not_found",
                  message: "That repo is not part of this chat.",
                }),
              ),
        ),
      ),
  };
};
