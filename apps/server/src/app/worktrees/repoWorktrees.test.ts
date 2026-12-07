import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RepoId, type Repo } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { createRepoWorktree } from "./createRepoWorktree.ts";
import { listRepoWorktrees } from "./listRepoWorktrees.ts";
import { removeRepoWorktree } from "./removeRepoWorktree.ts";

const temp = () => realpathSync(mkdtempSync(join(tmpdir(), "simplkode-rw-")));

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
  // The worktrees folder doesn't exist yet: creating one makes it.
  return { checkout, repo, folder: join(temp(), "worktrees") };
};

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);
const fails = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(Effect.flip(effect));

describe("repo worktrees", () => {
  it("creates one in <folder>/<slug>/<name> and removes it, tidying up", async () => {
    const { repo, folder } = setup();
    const created = await run(createRepoWorktree(repo, "one", folder));
    const path = join(realpathSync(folder), "app", "one");

    expect(created).toEqual({
      path,
      branch: "one",
      state: "clean",
      managed: true,
    });
    expect((await fails(createRepoWorktree(repo, "one", folder))).reason).toBe(
      "exists",
    );

    await run(removeRepoWorktree(repo, path, false, folder));
    expect(existsSync(path)).toBe(false);
    expect(existsSync(join(realpathSync(folder), "app"))).toBe(false);
  });

  it("removes a dirty one only when forced", async () => {
    const { repo, folder } = setup();
    const { path } = await run(createRepoWorktree(repo, "two", folder));
    writeFileSync(join(path, "draft.txt"), "unsaved work");

    expect((await run(listRepoWorktrees(repo, folder)))[0]?.state).toBe(
      "dirty",
    );
    expect(
      (await fails(removeRepoWorktree(repo, path, false, folder))).reason,
    ).toBe("dirty");
    expect(existsSync(path)).toBe(true);

    await run(removeRepoWorktree(repo, path, true, folder));
    expect(existsSync(path)).toBe(false);
  });

  it("keeps working after the repo's slug changes, and tidies the old folder", async () => {
    const { repo, folder } = setup();
    const { path } = await run(createRepoWorktree(repo, "old", folder));
    const renamed: Repo = { ...repo, slug: "renamed" };

    const [listed] = await run(listRepoWorktrees(renamed, folder));
    expect(listed).toMatchObject({ path, managed: true, state: "clean" });
    expect(path).toBe(join(realpathSync(folder), "app", "old"));

    await run(removeRepoWorktree(renamed, path, false, folder));
    expect(existsSync(join(realpathSync(folder), "app"))).toBe(false);
    expect(existsSync(folder)).toBe(true);
  });

  it("never removes the worktrees folder itself", async () => {
    const { checkout, repo, folder } = setup();
    await run(createRepoWorktree(repo, "keep", folder));
    const loose = join(realpathSync(folder), "loose");
    execFileSync("git", ["worktree", "add", "-q", "-b", "loose", loose], {
      cwd: checkout,
    });
    await run(
      removeRepoWorktree(
        repo,
        join(realpathSync(folder), "app", "keep"),
        false,
        folder,
      ),
    );

    await run(removeRepoWorktree(repo, loose, false, folder));
    expect(existsSync(loose)).toBe(false);
    expect(existsSync(folder)).toBe(true);
  });

  it("lists worktrees elsewhere but leaves them be", async () => {
    const { checkout, repo, folder } = setup();
    const elsewhere = join(temp(), "theirs");
    execFileSync("git", ["worktree", "add", "-q", "-b", "theirs", elsewhere], {
      cwd: checkout,
    });

    const [listed] = await run(listRepoWorktrees(repo, folder));
    expect(listed).toMatchObject({ path: elsewhere, managed: false });
    expect(
      (await fails(removeRepoWorktree(repo, elsewhere, true, folder))).reason,
    ).toBe("not_managed");
    expect(existsSync(elsewhere)).toBe(true);
    expect(
      (await fails(removeRepoWorktree(repo, "/nope", true, folder))).reason,
    ).toBe("not_found");
  });
});
