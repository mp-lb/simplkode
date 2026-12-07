import {
  resolveRepoSettings,
  type Repo,
  type RepoConfigStatus,
  type RepoId,
  type ResolvedRepo,
} from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";
import type { ReposStore } from "./makeRepos.ts";
import { readRepoConfig } from "./readRepoConfig.ts";

/** A repo's file as last read, and the stored repo it was read for. */
type Read = {
  readonly localPath: string;
  readonly updatedAt: string;
  readonly config: RepoConfigStatus;
};

/**
 * The repos with their settings in effect: each stored repo merged with its
 * `.simplkode/config.yaml`, kept live as the stored repos change. There's
 * no file watcher: a repo's file is read when it's first seen and whenever
 * the app saves it, and again on `refresh`, which the client asks for when
 * the repo list opens and the server does before acting on repo settings.
 */
export const makeResolvedRepos = (repos: ReposStore) =>
  Effect.gen(function* () {
    const lock = yield* Semaphore.make(1);
    const reads = new Map<RepoId, Read>();
    const resolved = yield* SubscriptionRef.make<ReadonlyArray<ResolvedRepo>>(
      [],
    );

    const isStale = (repo: Repo) => {
      const read = reads.get(repo.id);
      return (
        read === undefined ||
        read.localPath !== repo.localPath ||
        read.updatedAt !== repo.updatedAt
      );
    };

    /** Re-reads the files of the stored repos `reread` picks (and any stale), and re-resolves them all. */
    const sync = (reread: (repo: Repo) => boolean) =>
      lock.withPermits(1)(
        Effect.gen(function* () {
          const stored = yield* repos.get;
          yield* Effect.forEach(
            stored.filter((repo) => reread(repo) || isStale(repo)),
            (repo) =>
              Effect.gen(function* () {
                const config = yield* readRepoConfig(repo.localPath);
                if (config._tag === "invalid")
                  yield* Effect.logWarning(
                    "Ignoring invalid repo .simplkode/config.yaml",
                    { slug: repo.slug, reason: config.message },
                  );
                reads.set(repo.id, {
                  localPath: repo.localPath,
                  updatedAt: repo.updatedAt,
                  config,
                });
              }),
            { concurrency: 8, discard: true },
          );
          const ids = new Set(stored.map((repo) => repo.id));
          for (const id of reads.keys()) if (!ids.has(id)) reads.delete(id);

          const next = stored.map((repo) =>
            resolveRepoSettings(
              repo,
              reads.get(repo.id)?.config ?? { _tag: "missing" },
            ),
          );
          yield* SubscriptionRef.set(resolved, next);
          return next;
        }),
      );

    yield* sync(() => false);
    yield* repos.changes.pipe(
      Stream.runForEach(() => sync(() => false)),
      Effect.forkScoped,
    );

    /**
     * Reads the files of `ids` (every repo when left out) off disk again,
     * giving every repo with what's now in effect.
     */
    const refresh = (ids?: ReadonlyArray<RepoId>) => {
      const wanted = ids ? new Set(ids) : null;
      return sync((repo) => wanted === null || wanted.has(repo.id));
    };

    return {
      changes: SubscriptionRef.changes(resolved),
      refresh,
    };
  });

export type ResolvedReposStore = Effect.Success<
  ReturnType<typeof makeResolvedRepos>
>;
