import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RepoId, type Repo } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { createRepoWorktree } from "../worktrees/createRepoWorktree.ts";
import { cleanUpWorktrees } from "./cleanUpWorktrees.ts";

const temp = () => realpathSync(mkdtempSync(join(tmpdir(), "simplkode-cu-")));

const setup = () => {
  const checkout = temp();
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: checkout });
  execFileSync(
    "git",
    [
      "-c",
      "user.email=a@b.c",
      "-c",
      "user.name=A",
      "commit",
      "-q",
      "--allow-empty",
      "-m",
      "first",
    ],
    { cwd: checkout },
  );
  const repo: Repo = {
    id: RepoId.make(crypto.randomUUID()),
    slug: "app",
    localPath: checkout,
    remote: "acme/app",
    type: "github",
    tags: [],
    emoji: "",
    description: "",
    setupCommand: "",
    pinned: false,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
  return { repo, folder: join(temp(), "worktrees") };
};

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

describe("cleanUpWorktrees", () => {
  it("removes a session's clean worktrees and leaves its checkouts alone", async () => {
    const { repo, folder } = setup();
    const { path } = await run(createRepoWorktree(repo, "one", folder));

    const problems = await run(
      cleanUpWorktrees({
        links: [
          { id: repo.id, worktree: path },
          { id: repo.id, worktree: null },
        ],
        repos: [repo],
        force: false,
        worktreesFolder: folder,
      }),
    );

    expect(problems).toEqual([]);
    expect(existsSync(path)).toBe(false);
    expect(existsSync(repo.localPath)).toBe(true);
  });

  it("keeps a dirty worktree, as a problem, unless forced", async () => {
    const { repo, folder } = setup();
    const { path } = await run(createRepoWorktree(repo, "two", folder));
    writeFileSync(join(path, "draft.txt"), "unsaved work");
    const input = {
      links: [{ id: repo.id, worktree: path }],
      repos: [repo],
      worktreesFolder: folder,
    };

    const problems = await run(cleanUpWorktrees({ ...input, force: false }));
    expect(problems.map((p) => [p.repoId, p.path, p.reason])).toEqual([
      [repo.id, path, "dirty"],
    ]);
    expect(existsSync(path)).toBe(true);

    expect(await run(cleanUpWorktrees({ ...input, force: true }))).toEqual([]);
    expect(existsSync(path)).toBe(false);
  });

  it("counts a worktree that's already gone, or whose repo was deleted, as cleaned up", async () => {
    const { repo, folder } = setup();

    const problems = await run(
      cleanUpWorktrees({
        links: [
          { id: repo.id, worktree: join(folder, "app", "gone") },
          { id: RepoId.make(crypto.randomUUID()), worktree: "/nowhere" },
        ],
        repos: [repo],
        force: false,
        worktreesFolder: folder,
      }),
    );

    expect(problems).toEqual([]);
  });
});
