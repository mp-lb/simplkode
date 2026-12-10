import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as NodeServices from "@effect/platform-node/NodeServices";
import {
  RepoId,
  type Repo,
  type SessionRepo,
  type SetupEvent,
} from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { describe, expect, it } from "vitest";
import { prepareSessionRepos } from "./prepareSessionRepos.ts";

const temp = () => realpathSync(mkdtempSync(join(tmpdir(), "simplkode-prep-")));

const git = (cwd: string, ...args: Array<string>) =>
  execFileSync("git", args, { cwd, encoding: "utf8" });

const makeRepo = (setupCommand: string): Repo => {
  const checkout = temp();
  git(checkout, "init", "-q", "-b", "main");
  git(
    checkout,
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

/** A draft's launches, holding the worktrees they make as the draft would. */
const makeDraft = () => {
  const draft = {
    held: [] as Array<SessionRepo>,
    unused: [] as Array<SessionRepo>,
    folder: join(temp(), "worktrees"),
    input: (repos: ReadonlyArray<Repo>, worktrees: boolean) => ({
      repos,
      repoIds: repos.map((repo) => repo.id),
      worktrees,
      worktreesFolder: draft.folder,
      held: [...draft.held],
      onMade: (made: SessionRepo) =>
        Effect.sync(() => {
          draft.held = [...draft.held.filter((h) => h.id !== made.id), made];
        }),
      onUnused: (unused: ReadonlyArray<SessionRepo>) =>
        Effect.sync(() => {
          draft.unused.push(...unused);
          draft.held = draft.held.filter((h) => !unused.includes(h));
        }),
    }),
  };
  return draft;
};

const launch = (
  draft: ReturnType<typeof makeDraft>,
  repos: ReadonlyArray<Repo>,
  worktrees = true,
) =>
  Effect.runPromise(
    prepareSessionRepos(draft.input(repos, worktrees)).pipe(
      Stream.runCollect,
      Effect.provide(NodeServices.layer),
    ),
  ) as Promise<ReadonlyArray<SetupEvent>>;

const prepare = (repo: Repo, worktrees = true) =>
  launch(makeDraft(), [repo], worktrees);

const worktreeCount = (repo: Repo) =>
  git(repo.localPath, "worktree", "list").trim().split("\n").length;

const outputOf = (events: ReadonlyArray<SetupEvent>) =>
  events.flatMap((e) => (e._tag === "output" ? [e.text] : [])).join("");

describe("prepareSessionRepos", () => {
  it("makes a worktree, runs the setup command in it, and ends ready", async () => {
    const repo = makeRepo("echo hello from $(basename $PWD) && echo oops >&2");
    const events = await prepare(repo);

    expect(events[0]).toEqual({
      _tag: "plan",
      steps: [
        {
          id: `worktree:${repo.id}`,
          label: "Create a worktree of app",
          command: null,
        },
        {
          id: `setup:${repo.id}`,
          label: "Set up app",
          command: repo.setupCommand,
        },
      ],
    });
    expect(events.map((e) => e._tag).filter((t) => t !== "output")).toEqual([
      "plan",
      "started",
      "done",
      "started",
      "done",
      "ready",
    ]);
    const ready = events.at(-1);
    if (ready?._tag !== "ready") throw new Error("not ready");
    const worktree = ready.prepared.repos[0]?.worktree ?? "";
    expect(outputOf(events)).toContain(
      `hello from ${worktree.split("/").at(-1)}`,
    );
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

  it("keeps the worktree with the draft when the setup command fails", async () => {
    const repo = makeRepo("echo installing; exit 3");
    const draft = makeDraft();
    const events = await launch(draft, [repo]);

    expect(events.at(-1)).toEqual({
      _tag: "failed",
      step: `setup:${repo.id}`,
      message: "The setup command exited with code 3.",
    });
    expect(outputOf(events)).toContain("installing");
    expect(worktreeCount(repo)).toBe(2);
    expect(draft.held).toHaveLength(1);
    expect(existsSync(draft.held[0]?.worktree ?? "")).toBe(true);
  });

  it("reuses the draft's worktree on the next launch", async () => {
    const repo = makeRepo("test -f again || { touch again; exit 1; }");
    const draft = makeDraft();
    await launch(draft, [repo]);
    const first = draft.held[0]?.worktree;

    const events = await launch(draft, [repo]);

    const plan = events[0];
    if (plan?._tag !== "plan") throw new Error("no plan");
    expect(plan.steps[0]?.label).toBe("Reuse the worktree of app");
    const ready = events.at(-1);
    if (ready?._tag !== "ready") throw new Error("not ready");
    expect(ready.prepared.repos).toEqual([{ id: repo.id, worktree: first }]);
    expect(worktreeCount(repo)).toBe(2);
    expect(draft.unused).toEqual([]);
  });

  it("gives up held worktrees the next launch doesn't use", async () => {
    const repo = makeRepo("exit 1");
    const draft = makeDraft();
    await launch(draft, [repo]);
    const held = [...draft.held];

    const events = await launch(draft, [repo], false);

    expect(events.at(-1)?._tag).toBe("ready");
    expect(draft.unused).toEqual(held);
    expect(draft.held).toEqual([]);
  });

  it("kills the setup command when interrupted, keeping the worktree", async () => {
    const repo = makeRepo("echo started; sleep 30");
    const draft = makeDraft();
    const started = Date.now();
    await Effect.runPromise(
      prepareSessionRepos(draft.input([repo], true)).pipe(
        Stream.takeUntil((e) => e._tag === "output"),
        Stream.runDrain,
        Effect.provide(NodeServices.layer),
      ),
    );

    expect(Date.now() - started).toBeLessThan(10_000);
    expect(draft.held).toHaveLength(1);
    expect(worktreeCount(repo)).toBe(2);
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

  it("fails without making anything when a repo is gone", async () => {
    const repo = makeRepo("");
    const events = await Effect.runPromise(
      prepareSessionRepos({
        ...makeDraft().input([], true),
        repoIds: [repo.id],
      }).pipe(Stream.runCollect, Effect.provide(NodeServices.layer)),
    );
    expect(events.at(-1)?._tag).toBe("failed");
  });
});
