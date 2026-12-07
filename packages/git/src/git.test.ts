import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { checkoutKind } from "./checkoutKind.ts";
import { remoteUrl } from "./remoteUrl.ts";
import { runGit } from "./runGit.ts";

const temp = () => mkdtempSync(join(tmpdir(), "simplkode-git-"));

describe("git", () => {
  it("tells checkouts from linked folders and plain ones", async () => {
    const root = temp();
    execFileSync("git", ["init", "-q"], { cwd: root });
    const linked = join(root, "linked");
    mkdirSync(linked);
    writeFileSync(join(linked, ".git"), "gitdir: elsewhere");

    expect(await Effect.runPromise(checkoutKind(root))).toBe("checkout");
    expect(await Effect.runPromise(checkoutKind(linked))).toBe("linked");
    expect(await Effect.runPromise(checkoutKind(temp()))).toBe("none");
  });

  it("reads a remote's URL, or null without one", async () => {
    const root = temp();
    execFileSync("git", ["init", "-q"], { cwd: root });
    expect(await Effect.runPromise(remoteUrl(root))).toBeNull();
    execFileSync("git", ["remote", "add", "origin", "git@github.com:a/b.git"], {
      cwd: root,
    });

    expect(await Effect.runPromise(remoteUrl(root))).toBe(
      "git@github.com:a/b.git",
    );
  });

  it("fails with Git's message outside a repo", async () => {
    const error = await Effect.runPromise(Effect.flip(remoteUrl(temp())));
    expect(error.reason).toBe("failed");
    expect(error.message).toMatch(/not a git repository/i);
  });

  it("says when there's no git on the PATH", async () => {
    const path = process.env.PATH;
    process.env.PATH = "";

    try {
      const error = await Effect.runPromise(
        Effect.flip(runGit(["--version"], { cwd: tmpdir() })),
      );

      expect(error.reason).toBe("not_installed");
    } finally {
      process.env.PATH = path;
    }
  });
});
