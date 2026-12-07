import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assert, describe, it } from "@effect/vitest";
import type { RepoContent } from "@mp-lb/simplcode-app";
import * as NodeSqliteClient from "@mp-lb/simplcode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";

import { runMigrations } from "../../persistence/Migrations.ts";
import { cloneRepo } from "./cloneRepo.ts";
import { makeRepos } from "./makeRepos.ts";
import { missingRepos } from "./missingRepos.ts";

const content = (
  slug: string,
  more: Partial<RepoContent> = {},
): RepoContent => ({
  slug,
  localPath: `/nowhere/${slug}`,
  remote: `acme/${slug}`,
  type: "github",
  emoji: "",
  description: "",
  tags: [],
  setupCommand: "",
  ...more,
});

const setup = Effect.gen(function* () {
  yield* runMigrations();
  return yield* makeRepos;
});

const withDb = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  effect.pipe(
    Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })),
  );

describe("missingRepos", () => {
  it.effect("lists cloneable repos with nothing at their path, by slug", () =>
    withDb(
      Effect.gen(function* () {
        const repos = yield* setup;
        const here = realpathSync(mkdtempSync(join(tmpdir(), "simplcode-")));
        yield* repos.create(content("zeta"));
        yield* repos.create(content("Alpha"));
        yield* repos.create(content("present", { localPath: here }));
        yield* repos.create(
          content("notes", { type: "folder", remote: null }),
        );

        assert.deepStrictEqual(
          missingRepos(yield* repos.get).map((repo) => repo.slug),
          ["Alpha", "zeta"],
        );
      }),
    ),
  );
});

describe("cloneRepo", () => {
  it.effect("refuses a path that already exists", () =>
    withDb(
      Effect.gen(function* () {
        const repos = yield* setup;
        const here = realpathSync(mkdtempSync(join(tmpdir(), "simplcode-")));
        const repo = yield* repos.create(content("app", { localPath: here }));

        const error = yield* Effect.flip(cloneRepo(repos, repo.id));
        assert.strictEqual(error.reason, "clone_failed");
        assert.include(error.message, "already exists");
      }),
    ),
  );

  it.effect("refuses a type with nothing to clone", () =>
    withDb(
      Effect.gen(function* () {
        const repos = yield* setup;
        const repo = yield* repos.create(
          content("notes", { type: "folder", remote: null }),
        );

        const error = yield* Effect.flip(cloneRepo(repos, repo.id));
        assert.strictEqual(error.reason, "clone_failed");
      }),
    ),
  );
});
