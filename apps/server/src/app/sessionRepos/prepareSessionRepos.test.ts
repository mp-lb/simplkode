import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { RepoId, type Repo, type SetupEvent } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { describe, expect, it } from "vitest";
import { prepareSessionRepos } from "./prepareSessionRepos.ts";

const temp = () => realpathSync(mkdtempSync(join(tmpdir(), "simplcode-prep-")));

const git = (cwd: string, ...args: Array<string>) =>
  execFileSync("git", args, { cwd, encoding: "utf8" });

const makeRepo = (setupCommand: string): Repo => {
  const checkout = temp();
  git(checkout, "init", "-q", "-b", "main");
  git(checkout, "-c", "user.email=a@b.c", "-c", "user.name=A", "commit", "-q", "--allow-empty", "-m", "first");
  return {
    id: RepoId.make(crypto.randomUUID()),
    slug: "app",
    localPath: checkout,
    remote: "acme/app",
    type: "github",
    emoji: "",
    description: "",
    tags: [],
    setupCommand,
    pinned: false,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
};

const prepare = (repo: Repo, worktrees = true) =>
  Effect.runPromise(
    prepareSessionRepos({
      repos: [repo],
      repoIds: [repo.id],
      worktrees,
      worktreesFolder: join(temp(), "worktrees"),
    }).pipe(Stream.runCollect, Effect.provide(NodeServices.layer)),
  ) as Promise<ReadonlyArray<SetupEvent>>;

const outputOf = (events: ReadonlyArray<SetupEvent>) =>
  events.flatMap((e) => (e._tag === "output" ? [e.text] : [])).join("");

describe("prepareSessionRepos", () => {
  it("makes a worktree, runs the setup command in it, and ends ready", async () => {
    const repo = makeRepo("echo hello from $(basename $PWD) && echo oops >&2");
    const events = await prepare(repo);

    expect(events[0]).toEqual({
      _tag: "plan",
      steps: [
        { id: `worktree:${repo.id}`, label: "Create a worktree of app", command: null },
        { id: `setup:${repo.id}`, label: "Set up app", command: repo.setupCommand },
      ],
    });
    expect(events.map((e) => e._tag).filter((t) => t !== "output")).toEqual([
      "plan", "started", "done", "started", "done", "ready",
    ]);
    const ready = events.at(-1);
    if (ready?._tag !== "ready") throw new Error("not ready");
    const worktree = ready.prepared.repos[0]?.worktree ?? "";
    expect(outputOf(events)).toContain(`hello from ${worktree.split("/").at(-1)}`);
    expect(outputOf(events)).toContain("oops");
    expect(existsSync(worktree)).toBe(true);
    expect(ready.prepared.instructions).toContain(worktree);
    expect(ready.prepared.folders).toEqual([worktree]);
  });

  it("gives back the repo's tags for the session to start with", async () => {
    const repo = { ...makeRepo(""), tags: ["web", "api"] };
    const ready = (await prepare(repo, false)).at(-1);
    if (ready?._tag !== "ready") throw new Error("not ready");
    expect(ready.prepared.tags).toEqual(["web", "api"]);
  });

  it("cleans up the worktree and its branch when the setup command fails", async () => {
    const repo = makeRepo("echo installing; exit 3");
    const events = await prepare(repo);

    const failed = events.at(-1);
    expect(failed).toEqual({
      _tag: "failed",
      step: `setup:${repo.id}`,
      message: "The setup command exited with code 3.",
    });
    expect(outputOf(events)).toContain("installing");
    expect(git(repo.localPath, "worktree", "list").trim().split("\n")).toHaveLength(1);
    expect(git(repo.localPath, "branch", "--list", "wt-*").trim()).toBe("");
  });

  it("kills the setup command and cleans up when interrupted", async () => {
    const repo = makeRepo("echo started; sleep 30");
    const started = Date.now();
    await Effect.runPromise(
      prepareSessionRepos({
        repos: [repo],
        repoIds: [repo.id],
        worktrees: true,
        worktreesFolder: join(temp(), "worktrees"),
      }).pipe(
        Stream.takeUntil((e) => e._tag === "output"),
        Stream.runDrain,
        Effect.provide(NodeServices.layer),
      ),
    );

    expect(Date.now() - started).toBeLessThan(10_000);
    expect(git(repo.localPath, "worktree", "list").trim().split("\n")).toHaveLength(1);
    expect(git(repo.localPath, "branch", "--list", "wt-*").trim()).toBe("");
  });

  it("skips the setup command when working in the checkout", async () => {
    const repo = makeRepo("exit 1");
    const events = await prepare(repo, false);

    expect(events.map((e) => e._tag)).toEqual(["plan", "ready"]);
    const ready = events.at(-1);
    if (ready?._tag !== "ready") throw new Error("not ready");
    expect(ready.prepared.repos).toEqual([{ id: repo.id, worktree: null }]);
    expect(ready.prepared.folders).toEqual([repo.localPath]);
  });

  it("uses setupCommand from .simplcode/config.yaml when app setupCommand is empty, and lets app override it", async () => {
    const repo = makeRepo("");
    mkdirSync(join(repo.localPath, ".simplcode"), { recursive: true });
    writeFileSync(
      join(repo.localPath, ".simplcode", "config.yaml"),
      "setupCommand: echo from-repo-config\n",
    );

    const fromFile = await prepare(repo);
    expect(fromFile.at(-1)?._tag).toBe("ready");
    expect(outputOf(fromFile)).toContain("from-repo-config");

    const overridden = await prepare({
      ...repo,
      setupCommand: "echo from-app-override",
    });
    expect(overridden.at(-1)?._tag).toBe("ready");
    expect(outputOf(overridden)).toContain("from-app-override");
    expect(outputOf(overridden)).not.toContain("from-repo-config");
  });

  it("fails without making anything when a repo is gone", async () => {
    const repo = makeRepo("");
    const events = await Effect.runPromise(
      prepareSessionRepos({
        repos: [],
        repoIds: [repo.id],
        worktrees: true,
        worktreesFolder: temp(),
      }).pipe(Stream.runCollect, Effect.provide(NodeServices.layer)),
    );
    expect(events.at(-1)?._tag).toBe("failed");
  });
});
