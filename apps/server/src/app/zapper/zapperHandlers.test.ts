import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AppSettings, Repo, SessionLabels } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import { afterEach, describe, expect, it } from "vitest";
import { zapperHandlers } from "./zapperHandlers.ts";

const folders: string[] = [];

afterEach(async () => {
  await Promise.all(
    folders
      .splice(0)
      .map((folder) => rm(folder, { recursive: true, force: true })),
  );
});

const makeTempDir = async () => {
  const folder = await mkdtemp(join(tmpdir(), "simplkode-zap-handler-"));
  folders.push(folder);
  return folder;
};

const sessionId = "session-1" as SessionId;

const makeDeps = (input: {
  readonly zapper: boolean;
  readonly repos: ReadonlyArray<Repo>;
  readonly labels: ReadonlyArray<SessionLabels>;
}) => ({
  settings: {
    get: Effect.succeed<AppSettings>({
      reposFolder: "~/Work",
      worktreesFolder: "/tmp/worktrees",
      organizerInstructions: "",
      integrations: { git: true, zapper: input.zapper },
    }),
  } as never,
  repos: {
    get: Effect.succeed(input.repos),
  } as never,
  labels: {
    current: Effect.succeed(input.labels),
  } as never,
});

const makeRepo = (id: string, slug: string, localPath: string): Repo => ({
  id: id as Repo["id"],
  slug: slug as Repo["slug"],
  type: "folder",
  localPath,
  remote: null,
  tags: [],
  emoji: "",
  description: "",
  setupCommand: "",
  pinned: false,
  createdAt: "2026-01-01T00:00:00.000Z" as Repo["createdAt"],
  updatedAt: "2026-01-01T00:00:00.000Z" as Repo["updatedAt"],
});

const makeLabels = (repoIds: ReadonlyArray<string>): SessionLabels => ({
  id: sessionId,
  snoozedUntil: null,
  archived: false,
  archivedAt: null,
  pinnedAt: null,
  pinPosition: null,
  tags: [],
  repos: repoIds.map((id) => ({ id: id as Repo["id"], worktree: null })),
  readAt: null,
  notes: "",
  snoozeNote: "",
});

describe("zapperHandlers", () => {
  it("returns empty overview and rejects commands when disabled", async () => {
    const dir = await makeTempDir();
    await writeFile(join(dir, "zap.yaml"), "project: demo\n");
    const repo = makeRepo("repo-1", "demo", dir);
    const handlers = zapperHandlers(
      makeDeps({
        zapper: false,
        repos: [repo],
        labels: [makeLabels([repo.id])],
      }),
    );

    expect(
      await Effect.runPromise(handlers.zapperOverview({ sessionId })),
    ).toEqual([]);

    const exit = await Effect.runPromiseExit(
      handlers.zapperCommand({ sessionId, repoId: repo.id, action: "up" }),
    );
    expect(Exit.isFailure(exit)).toBe(true);
  });

  it("reads overview only for session repos that have a zap file", async () => {
    const zapDir = await makeTempDir();
    const plainDir = await makeTempDir();
    await writeFile(
      join(zapDir, "zap.yaml"),
      [
        "project: demo-app",
        "tasks:",
        "  hello:",
        "    desc: Say hi",
        "    cmds:",
        "      - echo hi",
        "links:",
        "  - name: Web",
        "    url: http://localhost:3000",
        "",
      ].join("\n"),
    );

    const zapRepo = makeRepo("repo-1", "demo", zapDir);
    const plainRepo = makeRepo("repo-2", "plain", plainDir);
    const handlers = zapperHandlers(
      makeDeps({
        zapper: true,
        repos: [zapRepo, plainRepo],
        labels: [makeLabels([zapRepo.id, plainRepo.id])],
      }),
    );

    const overview = await Effect.runPromise(
      handlers.zapperOverview({ sessionId }),
    );
    expect(overview).toHaveLength(1);
    expect(overview[0]?.repoId).toBe(zapRepo.id);
    expect(overview[0]?.slug).toBe("demo");
    expect(overview[0]?.error).toBeNull();
    expect(overview[0]?.tasks).toEqual([{ name: "hello", desc: "Say hi" }]);
    expect(overview[0]?.links).toEqual([
      { name: "Web", url: "http://localhost:3000", isHomepage: false },
    ]);
  });
});
