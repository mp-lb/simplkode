import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assert, describe, it } from "@effect/vitest";
import {
  REPO_CONFIG_RELATIVE_PATH,
  type RepoContent,
  type ResolvedRepo,
} from "@mp-lb/simplcode-app";
import * as NodeSqliteClient from "@mp-lb/simplcode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";
import { runMigrations } from "../../persistence/Migrations.ts";
import { exportRepos } from "./exportRepos.ts";
import { flushRepoOverrides } from "./flushRepoOverrides.ts";
import { importRepos } from "./importRepos.ts";
import { makeRepos } from "./makeRepos.ts";
import {
  makeResolvedRepos,
  type ResolvedReposStore,
} from "./makeResolvedRepos.ts";

/** A repo folder whose `.simplcode/config.yaml` holds `yaml`. */
const folderWithConfig = (yaml: string) => {
  const dir = mkdtempSync(join(tmpdir(), "simplcode-overrides-"));
  writeConfig(dir, yaml);
  return dir;
};

const writeConfig = (dir: string, yaml: string) => {
  mkdirSync(join(dir, ".simplcode"), { recursive: true });
  writeFileSync(join(dir, REPO_CONFIG_RELATIVE_PATH), yaml);
};

const content = (
  localPath: string,
  more: Partial<RepoContent> = {},
): RepoContent => ({
  slug: "fitout",
  localPath,
  remote: "acme/fitout",
  type: "github",
  emoji: "",
  description: "",
  tags: [],
  setupCommand: "",
  ...more,
});

const setup = Effect.gen(function* () {
  yield* runMigrations();
  const repos = yield* makeRepos;
  const resolved = yield* makeResolvedRepos(repos);
  return { repos, resolved };
});

const withDb = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  effect.pipe(
    Effect.scoped,
    Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })),
  );

/** The first resolved list (from now on) that `ready` accepts, as the live list sends it. */
const resolvedWhen = (
  resolved: ResolvedReposStore,
  ready: (repos: ReadonlyArray<ResolvedRepo>) => boolean,
) =>
  resolved.changes.pipe(
    Stream.filter(ready),
    Stream.runHead,
    Effect.map(Option.getOrThrow),
  );

const FILE =
  'emoji: "🔧"\ndescription: Fit-out planner\ntags:\n  - web\nsetupCommand: pnpm install\n';

describe("makeResolvedRepos", () => {
  it.effect(
    "fills empty app values from the file, marking only app values as overrides",
    () =>
      withDb(
        Effect.gen(function* () {
          const { repos, resolved } = yield* setup;
          const dir = folderWithConfig(FILE);
          yield* repos.create(content(dir, { description: "Mine" }));

          const [repo] = yield* resolvedWhen(resolved, (all) => all.length > 0);
          assert.strictEqual(repo?.emoji, "🔧");
          assert.strictEqual(repo?.description, "Mine");
          assert.deepStrictEqual(repo?.tags, ["web"]);
          assert.strictEqual(repo?.setupCommand, "pnpm install");
          assert.deepStrictEqual(repo?.overrides, ["description"]);
          assert.strictEqual(repo?.config._tag, "loaded");
        }),
      ),
  );

  it.effect("follows app changes and re-reads files on refresh", () =>
    withDb(
      Effect.gen(function* () {
        const { repos, resolved } = yield* setup;
        const dir = folderWithConfig(FILE);
        const created = yield* repos.create(content(dir));

        // Saving in the app re-resolves the list.
        yield* repos.update(created.id, content(dir, { emoji: "🎼" }));
        const [saved] = yield* resolvedWhen(
          resolved,
          (all) => all[0]?.emoji === "🎼",
        );
        assert.deepStrictEqual(saved?.overrides, ["emoji"]);

        // A file edited on disk shows after a refresh.
        writeConfig(dir, 'emoji: "🔧"\ndescription: Edited\n');
        const [repo] = yield* resolved.refresh();
        assert.strictEqual(repo?.description, "Edited");
        assert.deepStrictEqual(repo?.tags, []);
      }),
    ),
  );
});

describe("flushRepoOverrides", () => {
  it.effect("writes the app's overrides to the file, then clears them", () =>
    withDb(
      Effect.gen(function* () {
        const { repos, resolved } = yield* setup;
        const dir = folderWithConfig(FILE);
        const created = yield* repos.create(
          content(dir, { description: "Mine" }),
        );

        yield* flushRepoOverrides(repos, created.id);

        assert.strictEqual((yield* repos.get)[0]?.description, "");
        const [repo] = yield* resolved.refresh();
        assert.strictEqual(repo?.description, "Mine");
        assert.deepStrictEqual(repo?.overrides, []);
      }),
    ),
  );
});

describe("exporting and importing repos with config files", () => {
  it.effect(
    "exports settings in effect and stores only overrides on import",
    () =>
      withDb(
        Effect.gen(function* () {
          const { repos, resolved } = yield* setup;
          const dir = folderWithConfig(FILE);
          yield* repos.create(content(dir, { description: "Mine" }));

          const data = exportRepos(yield* resolved.refresh());
          assert.deepStrictEqual(data.repos[0], {
            ...content(dir, {
              emoji: "🔧",
              description: "Mine",
              tags: ["web"],
              setupCommand: "pnpm install",
            }),
            pinned: false,
            overrides: ["description"],
          });

          // Importing it back changes nothing.
          const again = yield* importRepos(repos, {
            data,
            prune: false,
            dryRun: false,
          });
          assert.strictEqual(again.unchanged, 1);

          // Into another app, only the override is stored.
          yield* repos.remove((yield* repos.get)[0]!.id);
          yield* importRepos(repos, { data, prune: false, dryRun: false });
          const [stored] = yield* repos.get;
          assert.strictEqual(stored?.emoji, "");
          assert.strictEqual(stored?.description, "Mine");
          assert.deepStrictEqual(stored?.tags, []);
          assert.strictEqual(stored?.setupCommand, "");
        }),
      ),
  );

  it.effect("clears app values an export marks as inherited", () =>
    withDb(
      Effect.gen(function* () {
        const { repos, resolved } = yield* setup;
        const dir = folderWithConfig(FILE);
        // A value copied from the file into the app, as adding used to.
        yield* repos.create(content(dir, { emoji: "🔧" }));

        const data = exportRepos(yield* resolved.refresh());
        const plan = yield* importRepos(repos, {
          data: {
            ...data,
            repos: data.repos.map((repo) => ({ ...repo, overrides: [] })),
          },
          prune: false,
          dryRun: false,
        });
        assert.deepStrictEqual(plan.updated, [
          { slug: "fitout", fields: ["emoji"] },
        ]);
        assert.strictEqual((yield* repos.get)[0]?.emoji, "");
        assert.strictEqual((yield* resolved.refresh())[0]?.emoji, "🔧");
      }),
    ),
  );

  it.effect("treats every value in an older export as the app's own", () =>
    withDb(
      Effect.gen(function* () {
        const { repos } = yield* setup;
        const dir = folderWithConfig(FILE);
        yield* importRepos(repos, {
          data: {
            version: 1,
            repos: [{ ...content(dir, { emoji: "🎼" }), pinned: false }],
          },
          prune: false,
          dryRun: false,
        });
        assert.strictEqual((yield* repos.get)[0]?.emoji, "🎼");
      }),
    ),
  );
});
