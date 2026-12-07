import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { cloneRepo } from "./cloneRepo.ts";

const temp = () =>
  realpathSync(mkdtempSync(join(tmpdir(), "simplcode-clone-")));

const source = () => {
  const path = temp();

  const git = (...args: Array<string>) =>
    execFileSync("git", args, { cwd: path });

  git("init", "-q", "-b", "main");
  writeFileSync(join(path, "README.md"), "hello\n");
  git("add", ".");
  git(
    "-c",
    "user.email=a@b.c",
    "-c",
    "user.name=A",
    "commit",
    "-q",
    "-m",
    "first",
  );

  return path;
};

describe("cloneRepo", () => {
  it("clones into a new folder, making its parents", async () => {
    const folder = join(temp(), "Work", "nested", "app");
    await Effect.runPromise(cloneRepo(source(), folder));
    expect(existsSync(join(folder, "README.md"))).toBe(true);
  });

  it("fails with Git's reason for a folder that isn't empty", async () => {
    const folder = temp();
    writeFileSync(join(folder, "taken"), "");

    const error = await Effect.runPromise(
      Effect.flip(cloneRepo(source(), folder)),
    );

    expect(error.message).toMatch(/already exists/);
  });
});
