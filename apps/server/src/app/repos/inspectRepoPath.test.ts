import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RepoId, type Repo } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { inspectRepoPath } from "./inspectRepoPath.ts";

const added = (slug: string, localPath: string): Repo => ({
  id: RepoId.make(crypto.randomUUID()),
  slug,
  localPath,
  remote: null,
  type: "folder",
  tags: [],
  emoji: "",
  description: "",
  setupCommand: "",
  pinned: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
});

describe("inspectRepoPath", () => {
  it("reads the repo from its checkout, leaving the file's settings inherited", async () => {
    const root = mkdtempSync(join(tmpdir(), "simplcode-inspect-"));
    const path = join(root, "app");
    mkdirSync(join(path, ".simplcode"), { recursive: true });
    execFileSync("git", ["init", "-q"], { cwd: path });
    execFileSync(
      "git",
      ["remote", "add", "origin", "https://github.com/acme/app.git"],
      { cwd: path },
    );
    writeFileSync(
      join(path, ".simplcode", "config.yaml"),
      'slug: my-app\nemoji: "🔧"\nsetupCommand: pnpm install\n',
    );

    const inspected = await Effect.runPromise(inspectRepoPath(`${path} `, []));

    expect(inspected.problem).toBeNull();
    expect(inspected.repo).toEqual({
      slug: "my-app",
      localPath: path,
      remote: "acme/app",
      type: "github",
      tags: [],
      emoji: "",
      description: "",
      setupCommand: "",
    });
    expect(inspected.config).toEqual({
      _tag: "loaded",
      config: { slug: "my-app", emoji: "🔧", setupCommand: "pnpm install" },
    });
  });

  it("refuses a folder another repo uses", async () => {
    const root = mkdtempSync(join(tmpdir(), "simplcode-inspect-"));

    const inspected = await Effect.runPromise(
      inspectRepoPath(root, [added("notes", `${root}/`)]),
    );

    expect(inspected.repo).toBeNull();
    expect(inspected.problem).toBe("The repo notes already uses this folder.");
  });
});
