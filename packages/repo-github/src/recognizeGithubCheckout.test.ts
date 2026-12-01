import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { recognizeGithubCheckout } from "./recognizeGithubCheckout.ts";

const checkout = (origin?: string) => {
  const path = mkdtempSync(join(tmpdir(), "simplcode-github-"));
  execFileSync("git", ["init", "-q"], { cwd: path });
  if (origin)
    execFileSync("git", ["remote", "add", "origin", origin], { cwd: path });
  return path;
};

const problem = (folder: string) =>
  Effect.runPromise(Effect.flip(recognizeGithubCheckout(folder))).then(
    (error) => error.message,
  );

describe("recognizeGithubCheckout", () => {
  it("reads a GitHub origin, turning the short SSH form into a URL", async () => {
    expect(
      await Effect.runPromise(
        recognizeGithubCheckout(checkout("git@github.com:acme/app.git")),
      ),
    ).toEqual({ remoteUrl: "ssh://git@github.com/acme/app.git" });
  });

  it("says why anything else isn't a GitHub checkout", async () => {
    const linked = mkdtempSync(join(tmpdir(), "simplcode-github-"));
    writeFileSync(join(linked, ".git"), "gitdir: elsewhere");

    expect(await problem(mkdtempSync(join(tmpdir(), "x-")))).toBe(
      "It isn't a Git repo.",
    );

    expect(await problem(linked)).toMatch(/worktree or submodule/);
    expect(await problem(checkout())).toBe("It has no origin remote.");
    expect(await problem(checkout("https://gitlab.com/acme/app"))).toMatch(
      /github\.com/,
    );

    expect(await problem(checkout("../elsewhere"))).toMatch(/isn't a URL/);
  });
});
