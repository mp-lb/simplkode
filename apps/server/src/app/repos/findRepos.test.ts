import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Repo } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { findRepos } from "./findRepos.ts";

const gitRepo = (path: string, origin?: string) => {
  mkdirSync(path);
  execFileSync("git", ["init", "-q"], { cwd: path });
  if (origin)
    execFileSync("git", ["remote", "add", "origin", origin], { cwd: path });
};

const added = (slug: string, localPath: string): Repo => ({
  id: slug,
  slug,
  localPath,
  remoteUrl: `https://github.com/acme/${slug}`,
  type: "github",
  tags: [],
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
});

describe("findRepos", () => {
  it("lists what's in the folder and why some can't be added", async () => {
    const root = mkdtempSync(join(tmpdir(), "simplcode-repos-"));
    gitRepo(join(root, "https-app"), "https://github.com/acme/https-app.git");
    gitRepo(join(root, "ssh-app"), "git@github.com:acme/ssh-app.git");
    gitRepo(join(root, "gitlab-app"), "https://gitlab.com/acme/app");
    gitRepo(join(root, "no-origin"));
    gitRepo(join(root, "done"), "https://github.com/acme/done");
    gitRepo(join(root, "taken"), "https://github.com/acme/taken");
    mkdirSync(join(root, "plain"));
    mkdirSync(join(root, "bad name"));
    mkdirSync(join(root, ".hidden"));
    mkdirSync(join(root, "worktree"));
    writeFileSync(join(root, "worktree", ".git"), "gitdir: elsewhere");
    writeFileSync(join(root, "file.txt"), "");

    const found = await Effect.runPromise(
      findRepos(`${root}/`, [
        added("done", join(root, "done")),
        added("taken", "/somewhere/else"),
      ]),
    );

    expect(found.exists).toBe(true);
    const byName = Object.fromEntries(found.repos.map((r) => [r.name, r]));
    expect(Object.keys(byName)).toEqual([
      "bad name",
      "gitlab-app",
      "https-app",
      "no-origin",
      "plain",
      "ssh-app",
      "taken",
      "worktree",
    ]);
    expect(byName["https-app"]?.repo).toEqual({
      slug: "https-app",
      localPath: `${root}/https-app`,
      remoteUrl: "https://github.com/acme/https-app.git",
      type: "github",
      tags: [],
    });
    expect(byName["ssh-app"]?.repo?.remoteUrl).toBe(
      "ssh://git@github.com/acme/ssh-app.git",
    );
    expect(byName["gitlab-app"]?.problem).toMatch(/github\.com/);
    expect(byName["no-origin"]?.problem).toBe("It has no origin remote.");
    expect(byName["plain"]?.problem).toBe("It isn't a Git repo.");
    expect(byName["bad name"]?.problem).toMatch(/slug/);
    expect(byName["taken"]?.problem).toBe("Another repo has the slug taken.");
    expect(byName["worktree"]?.problem).toMatch(/worktree/);
  });

  it("finds nothing in a folder that doesn't exist", async () => {
    expect(await Effect.runPromise(findRepos("/no/such/folder", []))).toEqual({
      folder: "/no/such/folder",
      exists: false,
      repos: [],
    });
  });
});
