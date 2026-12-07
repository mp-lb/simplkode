import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import { beforeAll, describe, expect, it } from "vitest";
import { commitAll } from "./commitAll.ts";
import { readStatus } from "./readStatus.ts";
import { syncBranch } from "./syncBranch.ts";

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

const folder = () =>
  realpathSync(mkdtempSync(join(tmpdir(), "simplkode-sync-")));

const git = (cwd: string, ...args: Array<string>) =>
  execFileSync("git", args, { cwd }).toString();

// A clone of a bare remote, with one pushed commit on main.
const clone = () => {
  const remote = folder();
  git(remote, "init", "-q", "--bare", "-b", "main");
  const local = folder();
  git(local, "clone", "-q", remote, ".");
  git(local, "checkout", "-q", "-b", "main");
  git(local, "commit", "-q", "--allow-empty", "-m", "first");
  git(local, "push", "-q", "-u", "origin", "main");
  return { remote, local };
};

beforeAll(() => {
  Object.assign(process.env, {
    GIT_AUTHOR_NAME: "A",
    GIT_AUTHOR_EMAIL: "a@b.c",
    GIT_COMMITTER_NAME: "A",
    GIT_COMMITTER_EMAIL: "a@b.c",
  });
});

describe("commitAll", () => {
  it("commits every change, untracked files included", async () => {
    const { local } = clone();
    writeFileSync(join(local, "new.txt"), "hi");

    expect(await run(commitAll(local, "Add new"))).toMatchObject({
      status: "committed",
    });

    const status = await run(readStatus(local));
    expect(status.changes).toEqual([]);
    expect(status.ahead).toBe(1);
    expect(status.recentCommits[0]?.subject).toBe("Add new");
  });

  it("says when there's nothing to commit", async () => {
    const { local } = clone();
    expect(await run(commitAll(local, "Nothing"))).toMatchObject({
      status: "nothing_to_commit",
    });
  });
});

describe("syncBranch", () => {
  it("refuses with uncommitted changes", async () => {
    const { local } = clone();
    writeFileSync(join(local, "new.txt"), "hi");
    expect(await run(syncBranch(local, { publish: false }))).toMatchObject({
      status: "dirty",
    });
  });

  it("pushes local commits", async () => {
    const { local, remote } = clone();
    git(local, "commit", "-q", "--allow-empty", "-m", "second");

    expect(await run(syncBranch(local, { publish: false }))).toMatchObject({
      status: "synced",
      branch: "main",
    });

    expect(git(remote, "log", "-1", "--format=%s").trim()).toBe("second");
  });

  it("publishes a branch without an upstream only when asked", async () => {
    const { local, remote } = clone();
    git(local, "checkout", "-q", "-b", "feature");

    expect(await run(syncBranch(local, { publish: false }))).toMatchObject({
      status: "needs_publish",
      branch: "feature",
    });

    expect(await run(syncBranch(local, { publish: true }))).toMatchObject({
      status: "published",
    });

    expect(git(remote, "branch", "--list", "feature").trim()).toContain(
      "feature",
    );

    expect((await run(readStatus(local))).upstream).toBe("origin/feature");
  });
});
