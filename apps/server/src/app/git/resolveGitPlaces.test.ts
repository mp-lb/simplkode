import type { Repo, SessionLabels } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { resolveGitPlaces } from "./resolveGitPlaces.ts";

const sessionId = "session-1" as SessionId;

const makeRepo = (id: string, localPath: string): Repo => ({
  id: id as Repo["id"],
  slug: id as Repo["slug"],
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

const repos = [makeRepo("a", "/work/a"), makeRepo("b", "/work/b")];

const labels: ReadonlyArray<SessionLabels> = [
  {
    id: sessionId,
    snoozedUntil: null,
    archived: false,
    archivedAt: null,
    pinnedAt: null,
    pinPosition: null,
    tags: [],
    repos: [{ id: "b" as Repo["id"], worktree: "/worktrees/b-feature" }],
    readAt: null,
    notes: "",
    snoozeNote: "",
  },
];

const resolve = (target: Parameters<typeof resolveGitPlaces>[0]) =>
  Effect.runPromise(
    Effect.result(resolveGitPlaces(target, labels, repos)).pipe(
      Effect.map((result) =>
        result._tag === "Success"
          ? result.success.map(({ repo, folder, worktree }) => ({
              id: repo.id,
              folder,
              worktree,
            }))
          : result.failure.reason,
      ),
    ),
  );

describe("resolveGitPlaces", () => {
  it("uses every repo's own checkout for all repos", async () => {
    expect(await resolve({ _tag: "all" })).toEqual([
      { id: "a", folder: "/work/a", worktree: false },
      { id: "b", folder: "/work/b", worktree: false },
    ]);
  });

  it("narrows all repos to the picked ones", async () => {
    expect(
      await resolve({ _tag: "all", repoIds: ["b" as Repo["id"]] }),
    ).toEqual([{ id: "b", folder: "/work/b", worktree: false }]);
  });

  it("uses a session's worktree for its repos", async () => {
    expect(
      await resolve({
        _tag: "session",
        sessionId,
        repoIds: ["b" as Repo["id"]],
      }),
    ).toEqual([{ id: "b", folder: "/worktrees/b-feature", worktree: true }]);
  });

  it("refuses a repo the session doesn't have", async () => {
    expect(
      await resolve({
        _tag: "session",
        sessionId,
        repoIds: ["a" as Repo["id"]],
      }),
    ).toBe("not_found");
  });
});
