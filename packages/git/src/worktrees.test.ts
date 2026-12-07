import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { addWorktree } from "./addWorktree.ts";
import { isDirty } from "./isDirty.ts";
import { listWorktrees } from "./listWorktrees.ts";
import { removeWorktree } from "./removeWorktree.ts";

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

const repo = () => {
  const path = realpathSync(mkdtempSync(join(tmpdir(), "simplkode-wt-")));

  const git = (...args: Array<string>) =>
    execFileSync("git", args, { cwd: path });

  git("init", "-q", "-b", "main");
  git(
    "-c",
    "user.email=a@b.c",
    "-c",
    "user.name=A",
    "commit",
    "-q",
    "--allow-empty",
    "-m",
    "first",
  );

  return path;
};

describe("worktrees", () => {
  it("adds, lists and removes a worktree, keeping its branch", async () => {
    const checkout = repo();

    const path = join(
      realpathSync(mkdtempSync(join(tmpdir(), "simplkode-wts-"))),
      "one",
    );

    expect(await run(listWorktrees(checkout))).toEqual([]);
    await run(addWorktree(checkout, path, "one"));

    const [worktree] = await run(listWorktrees(checkout));
    expect(worktree).toMatchObject({
      path,
      branch: "one",
      locked: false,
      prunable: false,
    });

    expect(await run(isDirty(path))).toBe(false);

    await run(removeWorktree(checkout, path, false));
    expect(existsSync(path)).toBe(false);
    expect(await run(listWorktrees(checkout))).toEqual([]);
    expect(
      execFileSync("git", ["branch", "--list", "one"], {
        cwd: checkout,
      }).toString(),
    ).toMatch(/one/);
  });

  it("refuses a dirty worktree unless forced", async () => {
    const checkout = repo();

    const path = join(
      realpathSync(mkdtempSync(join(tmpdir(), "simplkode-wts-"))),
      "two",
    );

    await run(addWorktree(checkout, path, "two"));
    writeFileSync(join(path, "notes.txt"), "work in progress");

    expect(await run(isDirty(path))).toBe(true);
    const error = await run(Effect.flip(removeWorktree(checkout, path, false)));
    expect(error.reason).toBe("failed");
    expect(existsSync(path)).toBe(true);

    await run(removeWorktree(checkout, path, true));
    expect(existsSync(path)).toBe(false);
  });

  it("marks locked and missing worktrees, and drops a missing one's record", async () => {
    const checkout = repo();
    const root = realpathSync(mkdtempSync(join(tmpdir(), "simplkode-wts-")));
    await run(addWorktree(checkout, join(root, "locked"), "locked"));
    await run(addWorktree(checkout, join(root, "gone"), "gone"));
    execFileSync("git", ["worktree", "lock", join(root, "locked")], {
      cwd: checkout,
    });

    rmSync(join(root, "gone"), { recursive: true });

    const byBranch = Object.fromEntries(
      (await run(listWorktrees(checkout))).map((w) => [w.branch, w]),
    );

    expect(byBranch["locked"]?.locked).toBe(true);
    expect(byBranch["gone"]?.prunable).toBe(true);

    await run(removeWorktree(checkout, join(root, "gone"), false));
    expect((await run(listWorktrees(checkout))).map((w) => w.branch)).toEqual([
      "locked",
    ]);
  });
});
