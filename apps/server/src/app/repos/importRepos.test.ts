import { assert, describe, it } from "@effect/vitest";
import {
  DataExport,
  repoOverrides,
  resolveRepoSettings,
  type ExportedRepo,
  type Repo,
  type RepoContent,
} from "@mp-lb/simplkode-app";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { runMigrations } from "../../persistence/Migrations.ts";
import { exportRepos } from "./exportRepos.ts";
import { importRepos } from "./importRepos.ts";
import { makeRepos } from "./makeRepos.ts";

const content = (
  slug: string,
  more: Partial<RepoContent> = {},
): RepoContent => ({
  slug,
  localPath: `~/Work/${slug}`,
  remote: `acme/${slug}`,
  type: "github",
  emoji: "",
  description: "",
  tags: [],
  setupCommand: "",
  ...more,
});

const exported = (
  slug: string,
  more: Partial<ExportedRepo> = {},
): ExportedRepo => {
  const repo = { ...content(slug), pinned: false, ...more };
  return { ...repo, overrides: more.overrides ?? repoOverrides(repo) };
};

/** Exports `stored` as repos without config files, whose values are all the app's. */
const exportStored = (stored: ReadonlyArray<Repo>) =>
  exportRepos(
    stored.map((repo) => resolveRepoSettings(repo, { _tag: "missing" })),
  );

const setup = Effect.gen(function* () {
  yield* runMigrations();
  return yield* makeRepos;
});

const withDb = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  effect.pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })));

describe("exportRepos", () => {
  it.effect("exports every repo sorted by slug, without ids or times", () =>
    withDb(
      Effect.gen(function* () {
        const repos = yield* setup;
        yield* repos.create(content("zeta", { tags: ["b"] }));
        const alpha = yield* repos.create(content("Alpha", { emoji: "🎼" }));
        yield* repos.setPinned(alpha.id, true);

        const data = exportStored(yield* repos.get);
        assert.deepStrictEqual(data, {
          version: 1,
          repos: [
            exported("Alpha", { emoji: "🎼", pinned: true }),
            exported("zeta", { tags: ["b"] }),
          ],
        });
      }),
    ),
  );

  it.effect("round-trips through JSON into another app unchanged", () =>
    Effect.gen(function* () {
      const json = yield* withDb(
        Effect.gen(function* () {
          const source = yield* setup;
          const forum = yield* source.create(
            content("forum", {
              description: "Docs",
              tags: ["a", "b"],
              setupCommand: "pnpm i",
            }),
          );
          yield* source.setPinned(forum.id, true);
          yield* source.create(
            content("notes", { type: "folder", remote: null }),
          );
          return JSON.stringify(exportStored(yield* source.get));
        }),
      );

      // A second database stands in for another machine.
      yield* withDb(
        Effect.gen(function* () {
          const target = yield* setup;
          const data = Schema.decodeUnknownSync(
            Schema.fromJsonString(DataExport),
          )(json);
          const plan = yield* importRepos(target, {
            data,
            prune: false,
            dryRun: false,
          });
          assert.deepStrictEqual(plan, {
            added: ["forum", "notes"],
            updated: [],
            removed: [],
            unchanged: 0,
          });
          assert.strictEqual(
            JSON.stringify(exportStored(yield* target.get)),
            json,
          );

          // Importing the same file again changes nothing.
          const again = yield* importRepos(target, {
            data,
            prune: false,
            dryRun: false,
          });
          assert.deepStrictEqual(again, {
            added: [],
            updated: [],
            removed: [],
            unchanged: 2,
          });
        }),
      );
    }),
  );
});

describe("importRepos", () => {
  it.effect(
    "adds missing repos and updates changed fields, matching slugs ignoring case",
    () =>
      withDb(
        Effect.gen(function* () {
          const repos = yield* setup;
          const kept = yield* repos.create(content("kept"));
          yield* repos.create(content("Changed", { tags: ["x"] }));
          yield* repos.create(content("local-only"));

          const plan = yield* importRepos(repos, {
            data: {
              version: 1,
              repos: [
                exported("kept"),
                exported("changed", {
                  localPath: "~/Work/Changed",
                  remote: "acme/Changed",
                  tags: ["x", "y", "y"],
                  description: "New",
                  pinned: true,
                }),
                exported("new"),
              ],
            },
            prune: false,
            dryRun: false,
          });
          assert.deepStrictEqual(plan, {
            added: ["new"],
            updated: [
              { slug: "Changed", fields: ["description", "tags", "pinned"] },
            ],
            removed: [],
            unchanged: 1,
          });

          const after = exportStored(yield* repos.get).repos;
          assert.deepStrictEqual(
            after.map((repo) => repo.slug),
            ["Changed", "kept", "local-only", "new"],
          );
          // The existing repo keeps its slug and id; tags are deduplicated.
          assert.deepStrictEqual(
            after[0],
            exported("Changed", {
              tags: ["x", "y"],
              description: "New",
              pinned: true,
            }),
          );
          assert.isTrue((yield* repos.get).some((repo) => repo.id === kept.id));
        }),
      ),
  );

  it.effect("removes repos the export lacks only when pruning", () =>
    withDb(
      Effect.gen(function* () {
        const repos = yield* setup;
        yield* repos.create(content("kept"));
        yield* repos.create(content("gone"));
        const data: DataExport = { version: 1, repos: [exported("kept")] };

        const plain = yield* importRepos(repos, {
          data,
          prune: false,
          dryRun: false,
        });
        assert.deepStrictEqual(plain.removed, []);
        assert.strictEqual((yield* repos.get).length, 2);

        const pruned = yield* importRepos(repos, {
          data,
          prune: true,
          dryRun: false,
        });
        assert.deepStrictEqual(pruned.removed, ["gone"]);
        assert.deepStrictEqual(
          (yield* repos.get).map((repo) => repo.slug),
          ["kept"],
        );
      }),
    ),
  );

  it.effect("only reports changes on a dry run", () =>
    withDb(
      Effect.gen(function* () {
        const repos = yield* setup;
        yield* repos.create(content("old"));
        const before = exportStored(yield* repos.get);

        const plan = yield* importRepos(repos, {
          data: {
            version: 1,
            repos: [exported("old", { emoji: "🎼" }), exported("new")],
          },
          prune: true,
          dryRun: true,
        });
        assert.deepStrictEqual(plan, {
          added: ["new"],
          updated: [{ slug: "old", fields: ["emoji"] }],
          removed: [],
          unchanged: 0,
        });
        assert.deepStrictEqual(exportStored(yield* repos.get), before);
      }),
    ),
  );

  it.effect("rejects duplicate slugs and bad remotes, changing nothing", () =>
    withDb(
      Effect.gen(function* () {
        const repos = yield* setup;
        yield* repos.create(content("old"));

        const error = yield* Effect.flip(
          importRepos(repos, {
            data: {
              version: 1,
              repos: [
                exported("new"),
                exported("dup"),
                exported("DUP"),
                exported("bad", { remote: "not a remote" }),
              ],
            },
            prune: true,
            dryRun: false,
          }),
        );
        assert.strictEqual(error.reason, "invalid_import");
        assert.include(error.message, "DUP: listed more than once.");
        assert.include(error.message, "bad:");
        assert.deepStrictEqual(
          (yield* repos.get).map((repo) => repo.slug),
          ["old"],
        );
      }),
    ),
  );
});
